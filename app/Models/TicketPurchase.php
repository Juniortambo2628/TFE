<?php

namespace App\Models;

use App\Services\MpesaService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * A fan's ticket order.
 *
 * Paid for since Nov 2026. An order starts `pending_payment` with its seats
 * HELD (they are real `ticket_seats` rows, so the unique index still guards
 * against selling them twice) until `expires_at`. A payment confirms it; an
 * unpaid hold is released by `release()`, which gives the seats back.
 *
 *   pending_payment → confirmed     paid in time
 *   pending_payment → expired       hold ran out, seats released
 *   expired         → refund_due    the money arrived after the release
 */
class TicketPurchase extends Model
{
    public const PENDING = 'pending_payment';

    public const CONFIRMED = 'confirmed';

    public const EXPIRED = 'expired';

    public const REFUND_DUE = 'refund_due';

    /** How long seats are held while the fan pays. */
    public const HOLD_MINUTES = 10;

    protected $fillable = [
        'user_id', 'ticket_id', 'ticket_tier_id', 'tier_name',
        'ticket_block_id', 'block_code', 'ticket_box_id', 'box_name', 'quantity',
        'unit_price', 'total', 'currency',
        'reference', 'status', 'paid_with', 'expires_at', 'paid_at',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'unit_price' => 'decimal:2',
        'total' => 'decimal:2',
        'expires_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function ticket()
    {
        return $this->belongsTo(Ticket::class);
    }

    /**
     * The tier bought. Null for purchases predating tiered inventory, and for
     * one whose tier was later removed — `tier_name` is the snapshot that
     * keeps the receipt readable in both cases.
     */
    public function tier()
    {
        return $this->belongsTo(TicketTier::class, 'ticket_tier_id');
    }

    /** The block the seats are in; `block_code` is the receipt's snapshot. */
    public function block()
    {
        return $this->belongsTo(TicketBlock::class, 'ticket_block_id');
    }

    /** The seats this order holds. */
    public function seats()
    {
        return $this->hasMany(TicketSeat::class)->orderBy('row')->orderBy('number');
    }

    /** The hospitality box bought whole, if this order was one. */
    public function box()
    {
        return $this->belongsTo(TicketBox::class, 'ticket_box_id');
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Orders that were paid for. Every count of sales, seats sold or revenue
     * reads this, never the raw table: a hold is not a sale.
     */
    public function scopePaid(Builder $q): Builder
    {
        return $q->whereIn('status', [self::CONFIRMED]);
    }

    /** Unpaid holds whose time is up. */
    public function scopeLapsed(Builder $q): Builder
    {
        return $q->where('status', self::PENDING)->where('expires_at', '<', now());
    }

    public function isPending(): bool
    {
        return $this->status === self::PENDING;
    }

    public function isPaid(): bool
    {
        return $this->status === self::CONFIRMED;
    }

    /** Pending, and its hold has not yet run out. */
    public function isPayable(): bool
    {
        return $this->isPending() && $this->expires_at && $this->expires_at->isFuture();
    }

    /**
     * A payment in flight: an M-Pesa prompt or a Paystack checkout started
     * within the prompt window. A hold with one is not released, even past
     * its time, or a fan who entered their PIN at minute ten would pay for
     * seats somebody else was then sold.
     */
    public function hasLivePayment(): bool
    {
        return $this->payments()
            ->where('status', 'pending')
            ->where('created_at', '>=', now()->subMinutes(MpesaService::PENDING_TTL_MINUTES))
            ->exists();
    }

    /**
     * Give the held seats (or box) back and mark the order expired. Does
     * nothing to an order that is not a lapsed hold, or one with a payment
     * in flight, so it is safe to call from anywhere.
     */
    public function release(): bool
    {
        return DB::transaction(function () {
            /** @var self|null $fresh */
            $fresh = self::query()->whereKey($this->id)->lockForUpdate()->first();

            if (! $fresh || ! $fresh->isPending() || ($fresh->expires_at && $fresh->expires_at->isFuture())) {
                return false;
            }

            if ($fresh->hasLivePayment()) {
                return false;
            }

            $ticket = $fresh->ticket;

            if ($fresh->ticket_box_id) {
                TicketBox::query()->whereKey($fresh->ticket_box_id)
                    ->where('ticket_purchase_id', $fresh->id)
                    ->update(['booked_at' => null, 'ticket_purchase_id' => null]);
            } elseif ($fresh->ticket_block_id && ($block = $fresh->block)) {
                // Seats own the count: delete them, then re-derive upwards.
                TicketSeat::query()->where('ticket_purchase_id', $fresh->id)->delete();
                $block->syncSeatTotals();
                $block->tier?->syncBlockTotals();
                $ticket?->syncTierTotals();
            } elseif ($fresh->ticket_tier_id && ($tier = $fresh->tier)) {
                // A legacy tier with no blocks owns its own count.
                $tier->forceFill(['sold' => max(0, $tier->sold - $fresh->quantity)])->save();
                $ticket?->syncTierTotals();
            } elseif ($ticket) {
                $ticket->forceFill(['sold' => max(0, $ticket->sold - $fresh->quantity)])->save();
            }

            $fresh->forceFill(['status' => self::EXPIRED])->save();
            $this->setRawAttributes($fresh->getAttributes(), true);

            return true;
        });
    }

    /**
     * Release every lapsed hold (on one fixture, or everywhere). Called by
     * the scheduler every minute and lazily before a fixture is read or
     * sold, so a dev install with no scheduler still frees seats.
     */
    public static function releaseLapsed(?int $ticketId = null): int
    {
        return self::query()
            ->lapsed()
            ->when($ticketId, fn ($q) => $q->where('ticket_id', $ticketId))
            ->get()
            ->filter(fn (self $p) => $p->release())
            ->count();
    }
}
