<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A hospitality box of one fixture, sold whole at one price. See the
 * migration for why it is not part of the tiers.
 */
class TicketBox extends Model
{
    /**
     * Most boxes one fixture may have. The map draws them as ONE row along
     * the main stand (`boxLayout()` in lib/stadiumBowl.js); past this, each
     * box is too narrow to see or to click.
     */
    public const MAX_PER_FIXTURE = 24;

    /** Most seats in one box, and the fewest. */
    public const MAX_SEATS = 40;

    protected $fillable = [
        'ticket_id', 'code', 'name', 'seats', 'price', 'booked_at', 'ticket_purchase_id', 'sort_order',
    ];

    protected $casts = [
        'seats' => 'integer',
        'price' => 'decimal:2',
        'booked_at' => 'datetime',
        'sort_order' => 'integer',
    ];

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(TicketPurchase::class, 'ticket_purchase_id');
    }

    public function isBooked(): bool
    {
        return $this->booked_at !== null;
    }

    /** Booked by a fan through TFE: an order exists, so the box is not the partner's to change. */
    public function isSoldHere(): bool
    {
        return $this->ticket_purchase_id !== null;
    }

    /** available | sold_here | booked_elsewhere */
    public function status(): string
    {
        if ($this->isSoldHere()) {
            return 'sold_here';
        }

        return $this->isBooked() ? 'booked_elsewhere' : 'available';
    }
}
