<?php

namespace App\Notifications;

use App\Models\TicketPurchase;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Channels\WebPushChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * Payment received for a ticket order (Nov 2026), bell + opt-in text.
 *
 * Two outcomes: the order is confirmed, or the money arrived after its hold
 * was released and a refund is due. The second must reach the fan as plainly
 * as the first: they have paid and hold no seats.
 *
 * Not queued, for the same reason as BookingPaidNotification: it is sent in
 * the payment callback and the fan is looking at the page it lands on.
 */
class TicketPaidNotification extends Notification
{
    use Queueable;

    public function __construct(public TicketPurchase $purchase) {}

    public function via(object $notifiable): array
    {
        return ['database', WebPushChannel::class, SmsChannel::class];
    }

    public function toArray(object $notifiable): array
    {
        $p = $this->purchase;
        $match = $p->ticket ? $p->ticket->home_team.' vs '.$p->ticket->away_team : 'your match';
        $refund = $p->status === TicketPurchase::REFUND_DUE;

        return [
            'title' => $refund ? 'Payment arrived after your hold ended' : 'Tickets confirmed',
            'body' => $refund
                ? 'We received '.$this->money().' for '.$match.' after the seats were released, so it will be refunded. Reference '.$p->reference.'.'
                : $this->money().' received for '.$match.'. Your e-Ticket is ready; reference '.$p->reference.'.',
            'icon' => $refund ? 'fas fa-undo' : 'fas fa-ticket-alt',
            'action_url' => route('fan.tickets.orders.show', $p),
            'type' => 'ticket_paid',
            'ticket_purchase_id' => $p->id,
        ];
    }

    public function toSms(object $notifiable): string
    {
        $data = $this->toArray($notifiable);

        return 'TFE: '.$data['body'];
    }

    private function money(): string
    {
        return number_format((float) $this->purchase->total, 2).' '.$this->purchase->currency;
    }
}
