<?php

namespace App\Http\Controllers\Fan;

use App\Http\Controllers\Controller;
use App\Models\NotificationContact;
use App\Models\TicketPurchase;
use App\Services\TicketCheckout;
use App\Support\TicketSeatLabel;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * One ticket order (Nov 2026): the page a held order is paid from, the
 * M-Pesa "check your phone" screen, the Paystack return address and, once
 * paid, the receipt.
 *
 * Every action is the fan's own order only (404 otherwise, so another
 * fan's order id confirms nothing).
 */
class TicketOrderController extends Controller
{
    public function __construct(private TicketCheckout $checkout) {}

    public function show(Request $request, TicketPurchase $purchase)
    {
        $this->authorizeOwner($request, $purchase);

        // A hold that ran out is released on sight rather than shown as
        // payable until the scheduler gets to it.
        $purchase->release();

        $attempt = $this->checkout->mpesaAttempt($purchase);
        $purchase->refresh()->load(['ticket', 'seats', 'block']);

        $amount = (float) $purchase->total;
        $currency = $purchase->currency ?: 'USD';

        return Inertia::render('Fan/Tickets/Order', [
            'order' => $this->payload($purchase),
            'checkout' => [
                'mode' => $this->checkout->mode($currency, $amount),
                'methods' => $this->checkout->methods($currency, $amount),
            ],
            'mpesaAttempt' => $attempt && $attempt->status !== 'completed' ? [
                'id' => $attempt->id,
                'status' => $attempt->status,
                'created_at' => $attempt->created_at->toIso8601String(),
            ] : null,
            // The number the fan already verified for alerts, as a prefill.
            'mpesaPhone' => NotificationContact::where('user_id', $purchase->user_id)
                ->whereNotNull('verified_at')->latest('verified_at')->value('phone'),
        ]);
    }

    public function pay(Request $request, TicketPurchase $purchase)
    {
        $this->authorizeOwner($request, $purchase);

        $data = $request->validate([
            'method' => ['required', 'in:card,mpesa,virtual_card'],
            'phone' => ['nullable', 'string', 'max:25'],
        ]);

        $purchase->release();

        if ($data['method'] !== $purchase->paid_with && $purchase->isPending()) {
            $purchase->update(['paid_with' => $data['method']]);
        }

        return self::respond(
            $this->checkout->start($purchase, $data['method'], $data['phone'] ?? null, route('fan.tickets.orders.callback', $purchase)),
            $purchase,
        );
    }

    public function callback(Request $request, TicketPurchase $purchase)
    {
        $this->authorizeOwner($request, $purchase);

        [$ok, $message] = $this->checkout->verifyPaystack($purchase, (string) $request->query('reference', ''));

        return redirect()->route('fan.tickets.orders.show', $purchase)->with($ok ? 'success' : 'error', $message);
    }

    /**
     * Turn a TicketCheckout outcome into a response. Shared with the ticket
     * dialog's submit, which holds the seats and then starts payment here.
     */
    public static function respond(array $outcome, TicketPurchase $purchase)
    {
        $page = redirect()->route('fan.tickets.orders.show', $purchase);

        if (isset($outcome['redirect'])) {
            // Paystack's checkout is off-site; Inertia needs a full-page visit.
            return Inertia::location($outcome['redirect']);
        }

        if (isset($outcome['prompt'])) {
            return $page->with('success', 'Check your phone: enter your M-Pesa PIN to pay KES '.number_format($outcome['prompt']).'.');
        }

        if (isset($outcome['settled'])) {
            return $page->with('success', $outcome['settled'] === TicketPurchase::REFUND_DUE
                ? 'Your payment arrived after the hold ended. It will be refunded.'
                : 'Payment received. Your tickets are confirmed: reference '.$purchase->reference.'.');
        }

        return $page->with('error', $outcome['error'] ?? 'Payment could not be started.');
    }

    private function authorizeOwner(Request $request, TicketPurchase $purchase): void
    {
        abort_unless($purchase->user_id === $request->user()->id, 404);
    }

    private function payload(TicketPurchase $p): array
    {
        $t = $p->ticket;

        return [
            'id' => $p->id,
            'reference' => $p->reference,
            'status' => $p->status,
            'expires_at' => $p->expires_at?->toIso8601String(),
            'paid_at' => $p->paid_at?->toIso8601String(),
            'quantity' => $p->quantity,
            'unit_price' => (float) $p->unit_price,
            'total' => (float) $p->total,
            'currency' => $p->currency,
            'paid_with' => $p->paid_with,
            'tier_name' => $p->tier_name,
            'block_code' => $p->block_code,
            'block_stand' => $p->block_code ? $p->block?->stand_name : null,
            'box_name' => $p->box_name,
            'seat_label' => TicketSeatLabel::for($p->seats),
            'match' => $t ? [
                'id' => $t->id,
                'home_team' => $t->home_team,
                'away_team' => $t->away_team,
                'kickoff_at' => $t->kickoff_at,
                'venue_name' => $t->venue_name,
                'venue_city' => $t->venue_city,
            ] : null,
        ];
    }
}
