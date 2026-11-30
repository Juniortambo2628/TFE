<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\TicketPurchase;
use App\Notifications\TicketPaidNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * The ONE way a ticket order flips to paid (Nov 2026): the demo path, the
 * Paystack callback and the Daraja callback / recovered query all come here,
 * as bookings all go through BookingSettlement.
 *
 * Idempotent: an order already confirmed is left alone, so two deliveries of
 * the same result cannot settle it twice.
 *
 * Money that arrives for an order whose hold was already released (a
 * Paystack checkout finished after the seats went back) is recorded and the
 * order is marked `refund_due`. It is never quietly confirmed: its seats may
 * belong to somebody else by then.
 */
class TicketSettlement
{
    public function settle(TicketPurchase $purchase, string $reference, string $method, ?Payment $payment = null): string
    {
        $status = DB::transaction(function () use ($purchase, $reference, $method, $payment) {
            /** @var TicketPurchase $locked */
            $locked = TicketPurchase::query()->whereKey($purchase->id)->lockForUpdate()->first();

            if ($payment) {
                $payment->update(['status' => 'completed', 'paid_at' => now()]);
            } else {
                Payment::create([
                    'user_id' => $locked->user_id,
                    'ticket_purchase_id' => $locked->id,
                    'amount' => $locked->total,
                    'currency' => $locked->currency,
                    'payment_method' => $method,
                    'transaction_id' => $reference,
                    'status' => 'completed',
                    'paid_at' => now(),
                ]);
            }

            if ($locked->isPaid() || $locked->status === TicketPurchase::REFUND_DUE) {
                return null; // already settled; nothing changes, nobody is told twice
            }

            if ($locked->status === TicketPurchase::EXPIRED) {
                Log::warning('Ticket payment arrived after the hold was released; refund due', [
                    'ticket_purchase_id' => $locked->id,
                    'reference' => $reference,
                ]);
                $locked->forceFill(['status' => TicketPurchase::REFUND_DUE, 'paid_at' => now()])->save();

                return TicketPurchase::REFUND_DUE;
            }

            // Pending, even a moment past its time: the hold was not released
            // (release() refuses while a payment is in flight), so the seats
            // are still this fan's.
            $locked->forceFill([
                'status' => TicketPurchase::CONFIRMED,
                'paid_at' => now(),
                'expires_at' => null,
            ])->save();

            return TicketPurchase::CONFIRMED;
        });

        $purchase->refresh();

        if ($status !== null) {
            $purchase->user?->notify(new TicketPaidNotification($purchase));
        }

        return $purchase->status;
    }
}
