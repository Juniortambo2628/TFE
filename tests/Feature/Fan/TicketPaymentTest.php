<?php

namespace Tests\Feature\Fan;

use App\Http\Controllers\Partner\TicketController;
use App\Models\Payment;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Models\TicketTier;
use App\Models\User;
use App\Notifications\TicketPaidNotification;
use App\Services\MpesaService;
use App\Support\NextStep;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Ticket orders are paid for (Nov 2026). An order holds its seats while the
 * fan pays, a payment confirms it, an unpaid hold gives the seats back, and
 * only paid orders count as sales.
 */
class TicketPaymentTest extends TestCase
{
    use RefreshDatabase;

    private User $partner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->partner = User::factory()->partner()->create(['partner_type' => 'ticketing_partner']);
    }

    private function fixture(): Ticket
    {
        $ticket = Ticket::create([
            'tournament_id' => 'afcon_2027',
            'partner_id' => $this->partner->id,
            'home_team' => 'Kenya',
            'away_team' => 'Nigeria',
            'venue_slug' => 'moi-kasarani',
            'venue_name' => 'Moi International Sports Centre, Kasarani',
            'venue_city' => 'Nairobi',
            'venue_country' => 'Kenya',
            'venue_capacity' => 48000,
            'stage' => 'Group Stage',
            'kickoff_at' => now()->addMonths(3),
            'price' => 60,
            'currency' => 'USD',
            'capacity' => 40000,
            'sold' => 0,
            'is_active' => true,
        ]);
        $ticket->seedDefaultTiers();

        return $ticket->fresh('tiers.blocks');
    }

    private function vip(Ticket $ticket): TicketTier
    {
        return $ticket->tiers->firstWhere('key', 'vip');
    }

    private function stub(array $stubs): void
    {
        // TestCase installs a catch-all fake and the FIRST match wins.
        Http::swap(new Factory);
        Http::fake($stubs);
    }

    private function livePaystack(int $verifiedMinor = 48000, string $currency = 'USD'): void
    {
        config(['services.paystack.secret' => 'sk_test_x']);
        $this->stub([
            'https://api.paystack.co/transaction/initialize' => Http::response(['data' => ['authorization_url' => 'https://checkout.paystack.com/t1']]),
            'https://api.paystack.co/transaction/verify/*' => Http::response(['data' => ['status' => 'success', 'amount' => $verifiedMinor, 'currency' => $currency]]),
        ]);
    }

    /** Two VIP seats (240 each) in the first block, paid by card. */
    private function order(User $fan, Ticket $ticket, array $extra = [])
    {
        $vip = $this->vip($ticket);

        return $this->actingAs($fan)->post(route('fan.tickets.buy', $ticket->id), array_merge([
            'quantity' => 2,
            'ticket_tier_id' => $vip->id,
            'ticket_block_id' => $vip->blocks->first()->id,
            'paid_with' => 'card',
        ], $extra), ['X-Inertia' => 'true']);
    }

    // --- Demo checkout (no gateway, local/testing) -------------------------

    public function test_with_no_gateway_in_testing_the_order_settles_as_a_demo(): void
    {
        Notification::fake();
        $fan = User::factory()->create();
        $ticket = $this->fixture();

        $this->order($fan, $ticket)->assertRedirect(route('fan.tickets.orders.show', TicketPurchase::sole()));

        $order = TicketPurchase::sole();
        $this->assertSame(TicketPurchase::CONFIRMED, $order->status);
        $this->assertNotNull($order->paid_at);
        $this->assertNull($order->expires_at);
        $this->assertSame(1, Payment::where('ticket_purchase_id', $order->id)->where('status', 'completed')->count());
        Notification::assertSentTo($fan, TicketPaidNotification::class);
    }

    // --- Paystack -----------------------------------------------------------

    public function test_a_card_order_holds_the_seats_and_goes_to_paystack(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $block = $this->vip($ticket)->blocks->first();

        $this->order($fan, $ticket)
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', 'https://checkout.paystack.com/t1');

        $order = TicketPurchase::sole();
        $this->assertSame(TicketPurchase::PENDING, $order->status);
        $this->assertTrue($order->expires_at->between(now()->addMinutes(9), now()->addMinutes(11)));
        $this->assertSame(2, $order->seats()->count(), 'The seats are held, not just counted.');
        $this->assertSame(2, $block->fresh()->sold, 'A held seat cannot be sold to anyone else.');

        $payment = Payment::sole();
        $this->assertSame($order->id, $payment->ticket_purchase_id);
        $this->assertSame('480.00', $payment->amount);
        $this->assertSame('pending', $payment->status);
    }

    public function test_the_paystack_return_is_verified_before_the_order_is_confirmed(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        $this->actingAs($fan)->get(route('fan.tickets.orders.callback', [$order, 'reference' => Payment::sole()->transaction_id]))
            ->assertRedirect(route('fan.tickets.orders.show', $order))
            ->assertSessionHas('success');

        $this->assertSame(TicketPurchase::CONFIRMED, $order->fresh()->status);
        $this->assertSame('completed', Payment::sole()->status);
    }

    public function test_an_underpaid_checkout_does_not_confirm_the_order(): void
    {
        $this->livePaystack(verifiedMinor: 100);
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        $this->actingAs($fan)->get(route('fan.tickets.orders.callback', [$order, 'reference' => Payment::sole()->transaction_id]))
            ->assertSessionHas('error');

        $this->assertSame(TicketPurchase::PENDING, $order->fresh()->status);
        $this->assertSame('failed', Payment::sole()->status);
    }

    public function test_a_demo_only_method_is_refused_when_payments_are_live(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();

        $this->order($fan, $ticket, ['paid_with' => 'virtual_card'])->assertSessionHasErrors('paid_with');

        $this->assertSame(0, TicketPurchase::count(), 'Nothing held for a method that cannot pay.');
    }

    public function test_with_no_way_to_pay_nothing_is_held(): void
    {
        $this->app['env'] = 'production'; // no gateway and no demo
        $fan = User::factory()->create();
        $ticket = $this->fixture();

        $this->order($fan, $ticket)->assertSessionHasErrors('paid_with');

        $this->assertSame(0, TicketPurchase::count());
        $this->assertSame(0, $this->vip($ticket)->blocks->first()->fresh()->sold);
    }

    // --- The hold -----------------------------------------------------------

    public function test_an_unpaid_hold_gives_its_seats_back_when_it_runs_out(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $block = $this->vip($ticket)->blocks->first();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        // Past the hold, but the Paystack checkout started 11 minutes ago is
        // still in flight: the seats stay with the fan who is paying.
        $this->travel(11)->minutes();
        $this->assertSame(0, TicketPurchase::releaseLapsed());
        $this->assertSame(2, $block->fresh()->sold);

        // Past the payment window too: released.
        $this->travel(5)->minutes();
        $this->artisan('tickets:release-holds')->assertSuccessful();

        $this->assertSame(TicketPurchase::EXPIRED, $order->fresh()->status);
        $this->assertSame(0, $order->seats()->count());
        $this->assertSame(0, $block->fresh()->sold);
        $this->assertSame(0, $ticket->fresh()->sold);

        // An older sale's backfill must not seat the released order again.
        $block->fresh()->seatAllSales();
        $this->assertSame(0, $order->seats()->count());
    }

    public function test_a_payment_after_the_release_is_recorded_as_a_refund_not_a_sale(): void
    {
        Notification::fake();
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();
        $reference = Payment::sole()->transaction_id;

        $this->travel(16)->minutes();
        TicketPurchase::releaseLapsed();

        $this->actingAs($fan)->get(route('fan.tickets.orders.callback', [$order, 'reference' => $reference]));

        $order->refresh();
        $this->assertSame(TicketPurchase::REFUND_DUE, $order->status);
        $this->assertSame(0, $order->seats()->count(), 'The seats are not taken back from whoever has them now.');
        $this->assertSame('completed', Payment::sole()->status, 'The money is on record.');
        Notification::assertSentTo($fan, TicketPaidNotification::class, fn ($n) => str_contains($n->toArray($fan)['title'], 'after your hold'));
    }

    public function test_a_held_box_goes_back_on_sale_when_the_hold_runs_out(): void
    {
        $this->livePaystack(verifiedMinor: 500000);
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $box = $ticket->boxes()->create(['code' => '1', 'name' => 'Skybox 1', 'seats' => 10, 'price' => 5000, 'sort_order' => 1]);

        $this->actingAs($fan)->post(route('fan.tickets.buy', $ticket->id), [
            'quantity' => 1, 'ticket_box_id' => $box->id, 'paid_with' => 'card',
        ], ['X-Inertia' => 'true'])->assertStatus(409);

        $this->assertTrue($box->fresh()->isBooked(), 'Off sale while the fan pays.');

        $this->travel(16)->minutes();
        TicketPurchase::releaseLapsed();

        $this->assertFalse($box->fresh()->isBooked());
        $this->assertNull($box->fresh()->ticket_purchase_id);
    }

    // --- Direct M-Pesa ------------------------------------------------------

    public function test_an_mpesa_order_pushes_a_prompt_and_the_callback_confirms_it(): void
    {
        config([
            'services.mpesa.env' => 'sandbox',
            'services.mpesa.shortcode' => '174379',
            'services.mpesa.consumer_key' => 'ck',
            'services.mpesa.consumer_secret' => 'cs',
            'services.mpesa.passkey' => 'pk',
            'services.mpesa.kes_per_usd' => 130,
        ]);
        $this->stub([
            'https://sandbox.safaricom.co.ke/oauth/v1/generate*' => Http::response(['access_token' => 'tok']),
            'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest' => Http::response([
                'ResponseCode' => '0', 'CheckoutRequestID' => 'wco_tix1',
            ]),
        ]);
        $fan = User::factory()->create();
        $ticket = $this->fixture();

        $this->order($fan, $ticket, ['paid_with' => 'mpesa', 'phone' => '0712345678'])
            ->assertRedirect(route('fan.tickets.orders.show', TicketPurchase::sole()))
            ->assertSessionHas('success');

        $order = TicketPurchase::sole();
        $this->assertSame(TicketPurchase::PENDING, $order->status);
        $payment = Payment::sole();
        $this->assertSame('62400.00', $payment->amount, '480 USD at 130.');

        $this->postJson(app(MpesaService::class)->callbackUrl($payment->transaction_id), ['Body' => ['stkCallback' => [
            'CheckoutRequestID' => 'wco_tix1',
            'ResultCode' => 0,
            'CallbackMetadata' => ['Item' => [
                ['Name' => 'Amount', 'Value' => 62400],
                ['Name' => 'MpesaReceiptNumber', 'Value' => 'TIX123'],
            ]],
        ]]])->assertOk();

        $this->assertSame(TicketPurchase::CONFIRMED, $order->fresh()->status);
        $this->assertSame('TIX123', $payment->fresh()->gateway_receipt);
    }

    // --- The order page and the counts --------------------------------------

    public function test_the_order_page_is_the_fans_own(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        $props = $this->actingAs($fan)->get(route('fan.tickets.orders.show', $order))->assertOk()->viewData('page')['props'];
        $this->assertSame('pending_payment', $props['order']['status']);
        $this->assertSame(['card'], $props['checkout']['methods']);
        $this->assertNotNull($props['order']['expires_at']);

        $other = User::factory()->create();
        $this->actingAs($other)->get(route('fan.tickets.orders.show', $order))->assertNotFound();
        $this->actingAs($other)->post(route('fan.tickets.orders.pay', $order), ['method' => 'card'])->assertNotFound();
    }

    public function test_a_lapsed_hold_cannot_be_paid(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        $this->travel(16)->minutes();

        $this->actingAs($fan)->post(route('fan.tickets.orders.pay', $order), ['method' => 'card'])
            ->assertRedirect(route('fan.tickets.orders.show', $order))
            ->assertSessionHas('error');

        $this->assertSame(TicketPurchase::EXPIRED, $order->fresh()->status);
        $this->assertSame(1, Payment::count(), 'No second checkout was started.');
    }

    public function test_only_paid_orders_count_as_sales(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);

        $stats = TicketController::statsFor($this->partner->id);
        $this->assertSame(0, $stats['orders']);
        $this->assertSame(0.0, $stats['revenue']);

        $order = TicketPurchase::sole();
        $this->actingAs($fan)->get(route('fan.tickets.orders.callback', [$order, 'reference' => Payment::sole()->transaction_id]));

        $stats = TicketController::statsFor($this->partner->id);
        $this->assertSame(1, $stats['orders']);
        $this->assertSame(2, $stats['seats_sold']);
        $this->assertSame(480.0, $stats['revenue']);
    }

    public function test_an_unpaid_order_is_the_fans_next_step(): void
    {
        $this->livePaystack();
        $fan = User::factory()->create();
        $ticket = $this->fixture();
        $this->order($fan, $ticket);
        $order = TicketPurchase::sole();

        $step = NextStep::forFan($fan->id, 'afcon_2027', false);
        $this->assertSame('pay', $step['kind']);
        $this->assertSame(route('fan.tickets.orders.show', $order), $step['href']);
        $this->assertSame(480.0, $step['amount']);

        $this->travel(11)->minutes();
        $this->assertNotSame(route('fan.tickets.orders.show', $order), NextStep::forFan($fan->id, 'afcon_2027', false)['href'] ?? null);
    }
}
