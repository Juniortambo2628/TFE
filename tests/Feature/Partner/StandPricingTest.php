<?php

namespace Tests\Feature\Partner;

use App\Models\Ticket;
use App\Models\TicketBlock;
use App\Models\TicketPurchase;
use App\Models\TicketTier;
use App\Models\User;
use App\Services\StadiumBowlService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Per-stand pricing: a block costs its stand's price, else its tier's.
 *
 * The partner sets it per stand (Partner → Pricing). The fan is charged the
 * block's price, "best available" takes the cheapest block with room first,
 * and the server refuses rather than charge above the price the fan was shown.
 */
class StandPricingTest extends TestCase
{
    use RefreshDatabase;

    private function partner(): User
    {
        return User::factory()->partner()->create(['partner_type' => 'ticketing_partner']);
    }

    private function fixture(User $partner, array $attrs = []): Ticket
    {
        $ticket = Ticket::create(array_merge([
            'tournament_id' => 'afcon_2027',
            'partner_id' => $partner->id,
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
        ], $attrs));

        $ticket->seedDefaultTiers();

        return $ticket->fresh('tiers.blocks');
    }

    private function tier(Ticket $ticket, string $key = 'vip'): TicketTier
    {
        return $ticket->tiers->firstWhere('key', $key);
    }

    private function setStand(TicketTier $tier, string $stand, ?float $price): void
    {
        $tier->blocks()->where('stand', $stand)->update(['price' => $price]);
    }

    private function buy(Ticket $ticket, array $data)
    {
        return $this->actingAs(User::factory()->create())->post(route('fan.tickets.buy', $ticket->id), $data);
    }

    // --- The fan side -------------------------------------------------------

    public function test_a_block_costs_its_stands_price_else_the_tiers(): void
    {
        $ticket = $this->fixture($this->partner());
        $vip = $this->tier($ticket); // base 240
        $this->setStand($vip, 'west', 300);
        $west = $vip->blocks()->where('stand', 'west')->first();
        $east = $vip->blocks()->where('stand', 'east')->first();

        $this->buy($ticket, ['quantity' => 2, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $west->id])->assertRedirect();
        $this->buy($ticket, ['quantity' => 1, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $east->id])->assertRedirect();

        $sales = TicketPurchase::orderBy('id')->get();
        $this->assertSame(['300.00', '600.00'], [$sales[0]->unit_price, $sales[0]->total]);
        $this->assertSame('240.00', $sales[1]->unit_price, 'No stand price: the tier price.');
    }

    public function test_best_available_takes_the_cheapest_block_with_room(): void
    {
        $ticket = $this->fixture($this->partner());
        $vip = $this->tier($ticket);
        $this->setStand($vip, 'north_east', 150);

        $this->buy($ticket, ['quantity' => 2, 'ticket_tier_id' => $vip->id])->assertRedirect();

        $sale = TicketPurchase::sole();
        $this->assertSame('north_east', $sale->block->stand);
        $this->assertSame('150.00', $sale->unit_price);
    }

    public function test_the_fan_is_never_charged_above_the_price_they_were_shown(): void
    {
        $ticket = $this->fixture($this->partner());
        $vip = $this->tier($ticket);
        $west = $vip->blocks()->where('stand', 'west')->first();
        // The fan saw 240; the partner raised the stand to 300 since.
        $this->setStand($vip, 'west', 300);

        $this->buy($ticket, [
            'quantity' => 1, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $west->id, 'quoted_unit_price' => 240,
        ])->assertSessionHasErrors('quantity');

        $this->assertSame(0, TicketPurchase::count());
        $this->assertSame(0, $west->fresh()->sold);

        // Quoted at (or above) the price: it goes through.
        $this->buy($ticket, [
            'quantity' => 1, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $west->id, 'quoted_unit_price' => 300,
        ])->assertRedirectContains('/fan/tickets/orders/');
    }

    public function test_a_cheaper_price_than_quoted_is_charged_as_it_is(): void
    {
        $ticket = $this->fixture($this->partner());
        $vip = $this->tier($ticket);
        $this->setStand($vip, 'north', 200);
        $north = $vip->blocks()->where('stand', 'north')->first();

        $this->buy($ticket, [
            'quantity' => 1, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $north->id, 'quoted_unit_price' => 240,
        ])->assertRedirect();

        $this->assertSame('200.00', TicketPurchase::sole()->unit_price);
    }

    public function test_the_from_price_is_the_cheapest_block_with_room(): void
    {
        $ticket = $this->fixture($this->partner());
        $vip = $this->tier($ticket);
        $this->setStand($vip, 'north', 200);
        $this->setStand($vip, 'south', 180);

        $this->assertSame(180.0, $vip->fresh()->fromPrice());

        // The cheapest stand sells out: the next cheapest is quoted.
        $vip->blocks()->where('stand', 'south')->get()->each(fn (TicketBlock $b) => $b->update(['sold' => $b->capacity]));
        $this->assertSame(200.0, $vip->fresh()->fromPrice());

        $bowl = app(StadiumBowlService::class)->forTicket($ticket->fresh('tiers.blocks'));
        $row = collect($bowl['tiers'])->firstWhere('key', 'vip');
        $this->assertSame(200.0, $row['from_price']);
        $this->assertSame(240.0, $row['price'], 'The base price is still sent.');
        $north = collect($row['blocks'])->firstWhere('stand', 'north');
        $this->assertSame(200.0, $north['price']);
    }

    public function test_a_change_never_touches_seats_already_sold(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $vip = $this->tier($ticket);
        $west = $vip->blocks()->where('stand', 'west')->first();
        $this->buy($ticket, ['quantity' => 1, 'ticket_tier_id' => $vip->id, 'ticket_block_id' => $west->id]);

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 240, 'stands' => ['west' => 400]]],
        ])->assertRedirect();

        $this->assertSame('240.00', TicketPurchase::sole()->unit_price);
    }

    // --- The partner side ---------------------------------------------------

    public function test_a_partner_sets_a_stand_price_on_every_block_of_that_stand(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $vip = $this->tier($ticket);

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 250, 'stands' => ['west' => 320, 'north' => null, 'south' => 250]]],
        ])->assertRedirect(route('partner.pricing.index', ['ticket' => $ticket->id]));

        $vip->refresh();
        $this->assertSame('250.00', $vip->price, 'The base price is saved.');
        $this->assertSame([320.0], $vip->blocks()->where('stand', 'west')->pluck('price')->map(fn ($p) => (float) $p)->unique()->values()->all());
        $this->assertSame(0, $vip->blocks()->where('stand', 'north')->whereNotNull('price')->count(), 'Blank follows the base.');
        $this->assertSame(0, $vip->blocks()->where('stand', 'south')->whereNotNull('price')->count(), 'Equal to the base is stored as no override.');
        $this->assertSame(250.0, $vip->blocks()->where('stand', 'east')->first()->unitPrice());
    }

    public function test_clearing_a_stand_price_returns_it_to_the_base(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $vip = $this->tier($ticket);
        $this->setStand($vip, 'west', 300);

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 240, 'stands' => ['west' => '']]],
        ])->assertRedirect();

        $this->assertSame(0, $vip->blocks()->whereNotNull('price')->count());
    }

    public function test_the_page_shows_the_partners_own_matches_and_grid(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $this->setStand($this->tier($ticket), 'west', 300);
        $this->fixture($this->partner(), ['home_team' => 'Ghana']);

        $props = $this->actingAs($partner)->get(route('partner.pricing.index'))->assertOk()->viewData('page')['props'];

        $this->assertSame([$ticket->id], array_column($props['fixtures'], 'id'));
        $vip = collect($props['grid']['tiers'])->firstWhere('key', 'vip');
        $this->assertSame(240.0, $vip['base']);
        $this->assertSame(300.0, $vip['stands']['west']['price']);
        $this->assertNull($vip['stands']['east']['price']);
        $this->assertCount(8, $props['stands']);
    }

    public function test_another_partner_cannot_price_the_match(): void
    {
        $ticket = $this->fixture($this->partner());

        $this->actingAs($this->partner())->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 1]],
        ])->assertNotFound();

        $this->assertSame('240.00', $this->tier($ticket)->fresh()->price);
    }

    public function test_prices_and_keys_are_validated(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 0, 'stands' => ['west' => -5]]],
        ])->assertSessionHasErrors(['tiers.vip.base', 'tiers.vip.stands.west']);

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['skybox' => ['base' => 100]],
        ])->assertSessionHasErrors('tiers');

        $this->actingAs($partner)->put(route('partner.pricing.update', $ticket), [
            'tiers' => ['vip' => ['base' => 100, 'stands' => ['penthouse' => 900]]],
        ])->assertSessionHasErrors('tiers');

        $this->assertSame('240.00', $this->tier($ticket)->fresh()->price, 'Nothing saved.');
    }
}
