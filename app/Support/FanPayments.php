<?php

namespace App\Support;

use App\Models\Payment;
use Illuminate\Support\Collection;

/** What a fan has paid through TFE (bookings and tickets), latest first: the dashboard and the wallet show the same rows. */
class FanPayments
{
    public static function recent(int $userId, int $limit): Collection
    {
        return Payment::query()
            ->where('user_id', $userId)
            ->where('status', 'completed')
            ->with(['booking', 'ticketPurchase.ticket'])
            ->orderByDesc('paid_at')
            ->orderByDesc('id')
            ->take($limit)
            ->get()
            ->map(fn (Payment $p) => [
                'id' => $p->id,
                'description' => $p->booking
                    ? $p->booking->package_name
                    : ($p->ticketPurchase?->ticket
                        ? 'Tickets: '.$p->ticketPurchase->ticket->home_team.' vs '.$p->ticketPurchase->ticket->away_team
                        : 'Payment'),
                'reference' => $p->gateway_receipt ?: $p->transaction_id,
                'method' => $p->payment_method,
                // What was charged, in the currency it was charged in (an
                // M-Pesa payment for a USD booking is in KES).
                'amount' => (float) $p->amount,
                'currency' => $p->currency ?: 'USD',
                'paid_at' => ($p->paid_at ?? $p->created_at)?->toIso8601String(),
                'href' => $p->booking
                    ? route('fan.bookings.show', $p->booking)
                    : ($p->ticketPurchase ? route('fan.tickets.orders.show', $p->ticketPurchase) : null),
            ])
            ->values();
    }
}
