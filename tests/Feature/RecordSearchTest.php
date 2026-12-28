<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Budget;
use App\Models\Listing;
use App\Models\LoanApplication;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Models\Tribe;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The header search of fans, schools and partners finds their own records, and nobody else's. */
class RecordSearchTest extends TestCase
{
    use RefreshDatabase;

    private const TOURNAMENT = 'afcon_2027';

    private function find(User $user, string $q): array
    {
        return $this->actingAs($user)->getJson(route('search.records', ['q' => $q]))->assertOk()->json('results');
    }

    private function trip(User $user, string $name, array $more = []): Budget
    {
        return Budget::create($more + [
            'user_id' => $user->id, 'tournament_id' => self::TOURNAMENT, 'name' => $name,
            'total_cost' => 100, 'match_ids' => [], 'breakdown' => [], 'is_active' => true, 'nights' => 2,
            'accommodation_level' => 'mid', 'flight_class' => 'economy', 'partner_status' => 'pending',
        ]);
    }

    private function fixture(User $partner, string $home = 'Kenya'): Ticket
    {
        return Ticket::create([
            'tournament_id' => self::TOURNAMENT, 'partner_id' => $partner->id, 'home_team' => $home, 'away_team' => 'Morocco',
            'venue_slug' => 'nyayo', 'venue_name' => 'Nyayo National Stadium', 'venue_city' => 'Nairobi', 'venue_country' => 'Kenya', 'venue_capacity' => 30000, 'stage' => 'Group A', 'kickoff_at' => now()->addYear(),
            'price' => 50, 'currency' => 'USD', 'capacity' => 100, 'sold' => 0, 'is_active' => true,
        ]);
    }

    private function order(User $fan, Ticket $ticket, string $reference, string $status = 'confirmed'): TicketPurchase
    {
        return TicketPurchase::create([
            'user_id' => $fan->id, 'ticket_id' => $ticket->id, 'quantity' => 1, 'unit_price' => 50, 'total' => 50,
            'currency' => 'USD', 'reference' => $reference, 'status' => $status, 'paid_with' => 'card',
        ]);
    }

    public function test_a_visitor_is_asked_to_sign_in(): void
    {
        $this->get(route('search.records', ['q' => 'kenya']))->assertRedirect(route('login'));
    }

    public function test_one_letter_finds_nothing(): void
    {
        $this->assertSame([], $this->find(User::factory()->create(), 'k'));
    }

    public function test_a_fan_finds_their_own_trips_bookings_and_orders_only(): void
    {
        $fan = User::factory()->create();
        $other = User::factory()->create();
        $ticket = $this->fixture(User::factory()->partner()->create(['partner_type' => 'ticketing_partner']));
        foreach ([$fan, $other] as $who) {
            $this->trip($who, "Safari trip {$who->id}");
            Booking::create(['user_id' => $who->id, 'tournament_id' => self::TOURNAMENT, 'package_name' => "Safari booking {$who->id}", 'package_type' => 'package', 'status' => 'pending_payment', 'total_amount' => 10, 'currency' => 'USD', 'booking_date' => now()]);
            $this->order($who, $ticket, "REF-{$who->id}");
        }

        $this->assertSame(["Safari trip {$fan->id}", "Safari booking {$fan->id}"], array_column($this->find($fan, 'safari'), 'title'));
        $this->assertSame(["REF-{$fan->id}"], array_column($this->find($fan, 'REF-'), 'text'));
        // A match is found by its city too.
        $this->assertContains('Tickets', array_column($this->find($fan, 'nairobi'), 'group'));
    }

    public function test_a_fan_finds_what_is_on_offer_but_not_what_is_hidden(): void
    {
        $fan = User::factory()->create();
        $live = ['tournament_id' => self::TOURNAMENT, 'moderation_status' => 'approved', 'is_active' => true];
        Listing::factory()->create(['name' => 'Coast live'] + $live);
        Listing::factory()->create(['name' => 'Coast hidden', 'is_active' => false] + $live);
        Listing::factory()->create(['name' => 'Coast draft', 'moderation_status' => 'pending'] + $live);
        foreach (['public', 'private', 'invite_only'] as $privacy) {
            Tribe::create(['name' => "Coast {$privacy}", 'slug' => "coast-{$privacy}", 'description' => 'x', 'privacy' => $privacy, 'created_by' => User::factory()->create()->id, 'tournament_id' => self::TOURNAMENT]);
        }

        $found = $this->find($fan, 'coast');
        $this->assertSame(['Coast live', 'Coast private', 'Coast public'], array_column($found, 'title'));
        foreach ($found as $row) {
            $this->assertStringStartsWith('/fan/', $row['to']);
        }

        Tribe::where('privacy', 'invite_only')->first()->addMember($fan);
        $this->assertContains('Coast invite_only', array_column($this->find($fan, 'coast'), 'title'));
    }

    public function test_a_partner_finds_only_their_own_requests_and_listings(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $rival = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $fan = User::factory()->create(['name' => 'Wanjiru Safari']);
        foreach ([$partner, $rival] as $who) {
            $listing = Listing::factory()->create(['name' => "Safari listing {$who->id}", 'publisher_type' => User::class, 'publisher_id' => $who->id]);
            $this->trip($fan, "Trip {$who->id}", ['listing_id' => $listing->id]);
        }

        $found = $this->find($partner, 'safari');
        $this->assertSame(["Trip {$partner->id}", "Safari listing {$partner->id}"], array_column($found, 'title'));
        $this->get($found[0]['to'])->assertOk();
    }

    public function test_a_ticketing_partner_finds_their_matches_and_sales(): void
    {
        [$partner, $rival] = User::factory()->partner()->count(2)->create(['partner_type' => 'ticketing_partner'])->all();
        $fan = User::factory()->create(['name' => 'Kenya Fan']);
        $this->order($fan, $this->fixture($partner), 'REF-MINE');
        $this->order($fan, $this->fixture($partner), 'REF-LAPSED', TicketPurchase::EXPIRED);
        $this->order($fan, $this->fixture($rival), 'REF-RIVAL');

        $found = collect($this->find($partner, 'kenya'))->groupBy('group');
        $this->assertCount(2, $found['Tickets']);
        $this->assertSame(['REF-MINE'], $found['Sales']->pluck('title')->all());
    }

    public function test_a_finance_partner_finds_loans_sent_to_them(): void
    {
        [$partner, $rival] = User::factory()->partner()->count(2)->create(['partner_type' => 'finance_partner'])->all();
        $fan = User::factory()->create(['name' => 'Amina Otieno']);
        foreach ([$partner, $rival] as $who) {
            LoanApplication::create(['user_id' => $fan->id, 'finance_partner_id' => $who->id, 'amount' => 100, 'purpose' => "For {$who->id}", 'status' => 'PENDING']);
        }

        $this->assertSame(["For {$partner->id}"], array_column($this->find($partner, 'amina'), 'text'));
    }

    public function test_a_school_finds_its_trips_and_not_the_fan_community(): void
    {
        $school = User::factory()->create(['account_type' => 'institution']);
        $this->trip($school, 'Coast tour');
        Tribe::create(['name' => 'Coast fans', 'slug' => 'coast-fans', 'description' => 'x', 'privacy' => 'public', 'created_by' => $school->id, 'tournament_id' => self::TOURNAMENT]);

        $this->assertSame(['Coast tour'], array_column($this->find($school, 'coast'), 'title'));
    }
}
