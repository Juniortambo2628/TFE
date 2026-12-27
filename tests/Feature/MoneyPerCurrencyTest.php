<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Budget;
use App\Models\Listing;
use App\Models\Message;
use App\Models\SavingsGoal;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Dollars and shillings are never added together, on any dashboard (Dec 2026). */
class MoneyPerCurrencyTest extends TestCase
{
    use RefreshDatabase;

    private function props(User $user, string $route): array
    {
        return $this->actingAs($user)->withSession(['active_tournament_id' => 'afcon_2027'])
            ->get(route($route))->assertOk()->viewData('page')['props'];
    }

    private function quoted(User $partner, string $currency, float $cost): Budget
    {
        $listing = Listing::factory()->create(['publisher_type' => User::class, 'publisher_id' => $partner->id, 'tournament_id' => 'afcon_2027']);

        return Budget::create([
            'user_id' => User::factory()->create()->id, 'tournament_id' => 'afcon_2027', 'listing_id' => $listing->id, 'accommodation_level' => 'premium', 'flight_class' => 'economy',
            'total_cost' => $cost, 'partner_cost' => $cost, 'partner_status' => 'approved', 'currency' => $currency,
            'match_ids' => ['db_1'], 'breakdown' => [], 'nights' => 3, 'is_active' => true,
        ]);
    }

    public function test_a_partners_revenue(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $this->quoted($partner, 'USD', 1500);
        $this->quoted($partner, 'USD', 500);
        $this->quoted($partner, 'KES', 130000);

        $this->assertEquals(['KES' => 130000, 'USD' => 2000], $this->props($partner, 'partner.dashboard')['stats']['revenue_by_currency']);
        $tile = collect($this->props($partner, 'partner.analytics')['tiles'])->firstWhere('label', 'Approved quotes');
        $this->assertSame('KES 130,000 + $2,000', $tile['value']);
    }

    public function test_a_fans_wallet_and_dashboard(): void
    {
        $fan = User::factory()->create();
        foreach ([['USD', 200, 1000], ['USD', 100, 500], ['KES', 5000, 90000]] as [$currency, $saved, $target]) {
            SavingsGoal::create(['user_id' => $fan->id, 'name' => 'Trip', 'current_amount' => $saved, 'target_amount' => $target, 'currency' => $currency, 'target_date' => now()->addYear()]);
        }
        foreach ([['USD', 1500], ['KES', 40000]] as [$currency, $paid]) {
            Booking::create([
                'user_id' => $fan->id, 'tournament_id' => 'afcon_2027', 'package_name' => 'Nairobi Weekender', 'package_type' => 'package',
                'status' => 'confirmed', 'total_amount' => $paid, 'currency' => $currency, 'amount_paid' => $paid,
                'booking_date' => now(), 'flight_info' => 'economy', 'accommodation' => '3_star', 'matches' => [],
            ]);
        }

        $wallet = $this->props($fan, 'fan.wallet');
        $this->assertEquals(['USD' => 300, 'KES' => 5000], (array) $wallet['saved']);
        $this->assertEquals(['USD' => 1500, 'KES' => 90000], (array) $wallet['target']);
        $this->assertEquals(['USD' => 1500, 'KES' => 40000], (array) $this->props($fan, 'fan.dashboard')['stats']['paid_by_currency']);

        // A fan with no goals has no target: the page once made one up.
        $this->assertSame([], (array) $this->props(User::factory()->create(), 'fan.wallet')['target']);
    }

    public function test_a_ticketing_partner_measures_ticket_sales(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'ticketing_partner']);
        $ticket = Ticket::create([
            'partner_id' => $partner->id, 'tournament_id' => 'afcon_2027', 'home_team' => 'Kenya', 'away_team' => 'Nigeria',
            'venue_slug' => 'talanta', 'venue_name' => 'Talanta', 'venue_city' => 'Nairobi', 'venue_country' => 'Kenya', 'venue_capacity' => 60000,
            'kickoff_at' => now()->addMonths(3), 'price' => 60, 'currency' => 'USD', 'capacity' => 100, 'sold' => 40, 'is_active' => true,
        ]);
        $order = ['user_id' => User::factory()->create()->id, 'ticket_id' => $ticket->id, 'unit_price' => 60, 'currency' => 'USD', 'paid_with' => 'card'];
        TicketPurchase::create($order + ['quantity' => 3, 'total' => 180, 'reference' => 'TKT-1', 'status' => 'confirmed']);
        // A hold is not a sale.
        TicketPurchase::create($order + ['quantity' => 2, 'total' => 120, 'reference' => 'TKT-2', 'status' => 'pending_payment']);

        $tiles = collect($this->props($partner, 'partner.analytics')['tiles'])->pluck('value', 'label');
        $this->assertSame(['3', '1', '$180.00'], [$tiles['Seats sold'], $tiles['Orders'], $tiles['Revenue']]);
    }

    public function test_a_partner_writes_only_to_fans_in_their_queue(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $mine = $this->quoted($partner, 'USD', 1500);
        $theirs = $this->quoted(User::factory()->partner()->create(['partner_type' => 'travel_agent']), 'USD', 900);

        $this->actingAs($partner)->post(route('partner.messages.store'), ['budget_id' => $theirs->id, 'body' => 'Hi'])->assertNotFound();
        $this->actingAs($partner)->post(route('partner.messages.store'), ['budget_id' => $mine->id, 'body' => 'Hi'])->assertSessionHas('success');
        $this->assertSame([$mine->user_id], Message::pluck('user_id')->all());
    }
}
