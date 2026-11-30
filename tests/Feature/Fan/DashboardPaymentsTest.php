<?php

namespace Tests\Feature\Fan;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The fan dashboard's Payment History and the count under "Total Paid"
 * (Nov 2026). History was a hard-coded empty list, so it read "No Payment
 * History" under a tile showing money paid; the count counted bookings
 * and called them transactions.
 */
class DashboardPaymentsTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_dashboard_lists_the_fans_payments_and_counts_them(): void
    {
        $fan = User::factory()->create();
        $other = User::factory()->create();
        $booking = Booking::create([
            'user_id' => $fan->id, 'tournament_id' => 'afcon_2027', 'package_name' => 'Nairobi Weekender',
            'package_type' => 'package', 'status' => 'confirmed', 'total_amount' => 1500, 'currency' => 'USD',
            'amount_paid' => 1500, 'booking_date' => now(), 'flight_info' => 'economy', 'accommodation' => '3_star', 'matches' => [],
        ]);
        Payment::create(['user_id' => $fan->id, 'booking_id' => $booking->id, 'amount' => 195000, 'currency' => 'KES',
            'payment_method' => 'mpesa', 'transaction_id' => 'TFE-1-A', 'gateway_receipt' => 'SGH1', 'status' => 'completed', 'paid_at' => now()]);
        Payment::create(['user_id' => $fan->id, 'booking_id' => $booking->id, 'amount' => 10, 'currency' => 'USD',
            'payment_method' => 'paystack', 'transaction_id' => 'TFE-1-B', 'status' => 'failed']);
        Payment::create(['user_id' => $other->id, 'amount' => 99, 'currency' => 'USD',
            'payment_method' => 'paystack', 'transaction_id' => 'X', 'status' => 'completed', 'paid_at' => now()]);

        $props = $this->actingAs($fan)->withSession(['active_tournament_id' => 'afcon_2027'])
            ->get(route('fan.dashboard'))->assertOk()->viewData('page')['props'];

        $this->assertCount(1, $props['recentPayments'], 'Completed payments of this fan only.');
        $row = $props['recentPayments'][0];
        $this->assertSame('Nairobi Weekender', $row['description']);
        $this->assertSame('KES', $row['currency'], 'In the currency it was charged in.');
        $this->assertSame('SGH1', $row['reference']);
        $this->assertSame(route('fan.bookings.show', $booking), $row['href']);
        $this->assertSame(1, $props['stats']['payments_count']);

        $activity = $props['activities'][0];
        $this->assertSame('Booking confirmed', $activity['title']);
        $this->assertSame('Nairobi Weekender', $activity['description']);
        $this->assertSame('USD', $activity['currency']);
    }
}
