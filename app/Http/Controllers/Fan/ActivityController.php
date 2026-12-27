<?php

namespace App\Http\Controllers\Fan;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\EventRsvp;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ActivityController extends Controller
{
    public function index()
    {
        $user = Auth::user();
        $userId = $user->id;

        // Fetch Bookings
        $bookings = Booking::where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($booking) {
                return [
                    'id' => 'booking_'.$booking->id,
                    'type' => 'booking',
                    'title' => $booking->package_name ?: 'Travel booking',
                    'status' => $booking->status,
                    'currency' => $booking->currency ?: 'USD',
                    'href' => route('fan.bookings.show', $booking),
                    'amount' => $booking->total_amount,
                    'date' => $booking->created_at->format('M j, Y'),
                    'raw_date' => $booking->created_at,
                    'icon' => 'fa-ticket-alt',
                ];
            });

        // Fetch Event RSVPs
        $rsvps = EventRsvp::with('event')
            ->where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($rsvp) {
                return [
                    'id' => 'rsvp_'.$rsvp->id,
                    'type' => 'rsvp',
                    'title' => $rsvp->event->title ?? 'Event',
                    'status' => $rsvp->status,
                    'href' => route('fan.events'),
                    'amount' => 0,
                    'date' => $rsvp->created_at->format('M j, Y'),
                    'raw_date' => $rsvp->created_at,
                    'icon' => 'fa-calendar-check',
                ];
            });

        // Combine and Sort
        $activities = $bookings->concat($rsvps)
            ->sortByDesc('raw_date')
            ->values();

        return Inertia::render('Fan/Activities', [
            'activities' => $activities,
        ]);
    }
}
