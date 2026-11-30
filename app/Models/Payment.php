<?php

namespace App\Models;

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
