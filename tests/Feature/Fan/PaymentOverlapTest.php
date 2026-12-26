<?php

namespace Tests\Feature\Fan;

use App\Models\BankSavingsLink;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\User;
use App\Notifications\BookingPaidNotification;
use App\Services\BookingSettlement;
use App\Services\MpesaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Money is credited once, and only on Safaricom's word (Dec 2026). Two
 * requests at once each hold their own copy of the rows, read before the
 * other finished, so these tests load both copies first.
 */
class PaymentOverlapTest extends TestCase
{
    use RefreshDatabase;

    private function booking(array $overrides = []): Booking
    {
        return Booking::create(array_merge([
            'user_id' => User::factory()->create()->id, 'tournament_id' => 'afcon_2027',
            'package_name' => 'Weekender', 'package_type' => 'Weekender',
            'status' => 'pending_payment', 'total_amount' => 1000, 'currency' => 'USD', 'amount_paid' => 0,
            'booking_date' => now(), 'expires_at' => now()->addDay(),
            'flight_info' => 'economy', 'accommodation' => '3_star', 'matches' => [],
        ], $overrides));
    }

    private function payment(Booking $booking, string $reference, float $settles = 500): Payment
    {
        return Payment::create([
            'user_id' => $booking->user_id, 'booking_id' => $booking->id, 'amount' => $settles * 130,
            'currency' => 'KES', 'settles_amount' => $settles, 'payment_method' => 'mpesa',
            'transaction_id' => $reference, 'gateway_reference' => 'co-'.$reference, 'status' => 'pending',
        ]);
    }

    public function test_the_same_result_arriving_twice_at_once_is_credited_once(): void
    {
        Notification::fake();
        $booking = $this->booking();
        $payment = $this->payment($booking, 'A');
        [$one, $two] = [Payment::find($payment->id), Payment::find($payment->id)];
        $one->load('booking');
        $two->load('booking');

        $mpesa = app(MpesaService::class);
        $this->assertSame('completed', $mpesa->applyResult($one, ['ResultCode' => 0]));
        $this->assertSame('completed', $mpesa->applyResult($two, ['ResultCode' => 0]));

        $this->assertEquals(500, $booking->fresh()->amount_paid);
        $this->assertSame('pending_payment', $booking->fresh()->status);
        Notification::assertSentTimes(BookingPaidNotification::class, 1);
    }

    public function test_two_different_payments_at_once_are_both_credited(): void
    {
        Notification::fake();
        $booking = $this->booking();
        [$a, $b] = [$this->payment($booking, 'A'), $this->payment($booking, 'B')];
        [$one, $two] = [Booking::find($booking->id), Booking::find($booking->id)];

        app(BookingSettlement::class)->settle($one, 'A', 500, 'USD', 'mpesa', $a);
        app(BookingSettlement::class)->settle($two, 'B', 500, 'USD', 'mpesa', $b);

        $this->assertEquals(1000, $booking->fresh()->amount_paid);
        $this->assertSame('confirmed', $booking->fresh()->status);
    }

    public function test_a_late_failure_does_not_undo_a_settled_payment(): void
    {
        Notification::fake();
        $booking = $this->booking();
        $payment = $this->payment($booking, 'A');
        $stale = Payment::find($payment->id);

        app(MpesaService::class)->applyResult($payment, ['ResultCode' => 0]);
        $this->assertSame('completed', app(MpesaService::class)->applyResult($stale, ['ResultCode' => 1037]));

        $this->assertSame('completed', $payment->fresh()->status);
    }

    public function test_a_callback_without_this_payments_secret_settles_nothing(): void
    {
        $booking = $this->booking();
        $payment = $this->payment($booking, 'A', 1000);
        $body = ['Body' => ['stkCallback' => ['CheckoutRequestID' => 'co-A', 'ResultCode' => 0]]];
        $other = app(MpesaService::class)->callbackUrl('B');

        foreach (['/mpesa/callback', '/mpesa/callback/guess', $other] as $url) {
            $this->postJson($url, $body)->assertOk();
            $this->assertSame('pending', $payment->fresh()->status);
            $this->assertSame('pending_payment', $booking->fresh()->status);
        }

        $this->postJson(app(MpesaService::class)->callbackUrl('A'), $body)->assertOk();
        $this->assertSame('confirmed', $booking->fresh()->status);
    }

    public function test_only_one_attempt_to_pay_runs_at_a_time(): void
    {
        $booking = $this->booking();
        $fan = $booking->user;
        $link = BankSavingsLink::create([
            'user_id' => $fan->id, 'provider' => config('savings.default'), 'external_ref' => 'x',
            'status' => 'active', 'state' => 's', 'consent_scopes' => BankSavingsLink::SCOPES, 'consented_at' => now(),
        ]);
        $lock = Cache::lock('booking-pay:'.$booking->id, 90);
        $lock->get();

        $this->actingAs($fan)->withSession(['auth.password_confirmed_at' => time()]);
        $this->post(route('fan.bookings.pay', $booking))->assertSessionHas('error');
        $this->post(route('fan.bookings.pay-from-savings', $booking), ['link_id' => $link->id, 'authorise' => '1'])
            ->assertSessionHas('error', 'A payment for this booking is already being made. Give it a moment.');
        $this->assertSame(0, Payment::count());

        // Released: the demo payment goes through, and a second click finds nothing owed.
        $lock->release();
        $this->post(route('fan.bookings.pay', $booking))->assertSessionHas('success');
        $this->post(route('fan.bookings.pay', $booking))->assertSessionHas('error');
        $this->assertEquals(1000, $booking->fresh()->amount_paid);
    }

    public function test_savings_are_not_used_while_a_phone_prompt_is_live(): void
    {
        $booking = $this->booking();
        $this->payment($booking, 'A', 1000);
        $link = BankSavingsLink::create([
            'user_id' => $booking->user_id, 'provider' => config('savings.default'), 'external_ref' => 'x',
            'status' => 'active', 'state' => 's', 'consent_scopes' => BankSavingsLink::SCOPES, 'consented_at' => now(),
        ]);

        $this->actingAs($booking->user)->withSession(['auth.password_confirmed_at' => time()])
            ->post(route('fan.bookings.pay-from-savings', $booking), ['link_id' => $link->id, 'authorise' => '1'])
            ->assertSessionHas('error');

        $this->assertSame(1, Payment::count());
        $this->assertEquals(0, $booking->fresh()->amount_paid);
    }
}
