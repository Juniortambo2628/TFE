<?php

namespace App\Models;

use App\Services\MpesaService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'booking_id',
        'ticket_purchase_id',
        'amount',
        'currency',
        'settles_amount',
        'payment_method',
        'transaction_id',
        'gateway_reference',
        'gateway_receipt',
        'status',
        'paid_at',
        'created_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'settles_amount' => 'decimal:2',
        'paid_at' => 'datetime',
    ];

    /**
     * Mark a payment that did not go through, unless it has been settled in
     * the meantime (Dec 2026). The status is checked in the database, not on
     * this copy: a late "failed" must never overwrite money received.
     */
    public function markFailed(): void
    {
        static::query()->whereKey($this->id)->where('status', '!=', 'completed')->update(['status' => 'failed']);
        $this->refresh();
    }

    /** An M-Pesa prompt is on the fan's phone for this booking right now. */
    public static function promptIsLive(int $bookingId): bool
    {
        return static::query()->where('booking_id', $bookingId)
            ->where('payment_method', 'mpesa')
            ->where('status', 'pending')
            ->whereNotNull('gateway_reference')
            ->where('created_at', '>=', now()->subMinutes(MpesaService::PENDING_TTL_MINUTES))
            ->exists();
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function booking()
    {
        return $this->belongsTo(Booking::class);
    }

    /** A ticket order this payment is for (Nov 2026); null for a booking's. */
    public function ticketPurchase()
    {
        return $this->belongsTo(TicketPurchase::class);
    }
}
