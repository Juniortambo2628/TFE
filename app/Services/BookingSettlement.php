<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Payment;
use App\Notifications\BookingPaidNotification;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * The ONE way a booking flips to paid (extracted Nov 2026 so the Paystack
 * callback, demo settlement and the Daraja STK callback cannot drift; bank
 * savings joined them in Dec 2026): record the payment, advance amount_paid,
 * set the booking's status from the arithmetic (partial → still pending, full
 * → confirmed), then notify.
 *
 * Amount is in the BOOKING's currency — `settles_amount` on the gateway row
 * already separates what was charged from what it cleared (Sprint 66).
 *
 * The booking and the payment are both read again under a row lock (Dec
 * 2026), as TicketSettlement does. The caller's copies may be stale: the
 * same result can arrive twice at once (callback and recovery query), and so
 * can two different payments for one booking.
 */
class BookingSettlement
{
    /** Returns whether this call credited the booking. */
    public function settle(Booking $booking, string $reference, float $amount, string $currency, string $method, ?Payment $payment = null): bool
    {
        $credited = DB::transaction(function () use ($booking, $reference, $amount, $currency, $method, $payment) {
            /** @var Booking $locked */
            $locked = Booking::query()->whereKey($booking->id)->lockForUpdate()->firstOrFail();

            if ($payment) {
                $row = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();
                if ($row->status === 'completed') {
                    return false; // this money is already on the booking
                }
                $row->update(['status' => 'completed', 'paid_at' => now()]);
            } else {
                Payment::create([
                    'user_id' => $locked->user_id,
                    'booking_id' => $locked->id,
                    'amount' => $amount,
                    'currency' => $currency,
                    'payment_method' => $method,
                    'transaction_id' => $reference,
                    'status' => 'completed',
                    'paid_at' => now(),
                ]);
            }

            $paid = round((float) $locked->amount_paid + $amount, 2);
            $total = (float) $locked->total_amount;
            $locked->update([
                'amount_paid' => $paid,
                'status' => $paid + 0.001 >= $total ? 'confirmed' : 'pending_payment',
            ]);

            if ($paid > $total + 0.001) {
                // Real money, so it is recorded, but somebody has to return it.
                Log::warning('Booking paid more than its total; refund due', [
                    'booking_id' => $locked->id,
                    'reference' => $reference,
                    'over_by' => round($paid - $total, 2),
                ]);
            }

            return true;
        });

        $booking->refresh();
        $payment?->refresh();

        if ($credited) {
            $booking->user?->notify(new BookingPaidNotification($booking, $amount, $currency));
        }

        return $credited;
    }

    /**
     * Run one attempt to pay a booking with no other beside it, on a fresh
     * copy of the booking. A double click otherwise reads the same balance
     * twice and asks a bank for it twice, which no check afterwards can undo.
     *
     * @param  Closure(Booking): mixed  $attempt
     */
    public function exclusively(Booking $booking, Closure $attempt): mixed
    {
        $lock = Cache::lock('booking-pay:'.$booking->id, 90);

        if (! $lock->get()) {
            return back()->with('error', 'A payment for this booking is already being made. Give it a moment.');
        }

        try {
            return $attempt($booking->refresh());
        } finally {
            $lock->release();
        }
    }
}
