<?php

namespace Tests\Feature\Partner;

use App\Models\Ticket;
use App\Models\TicketBox;
use App\Models\TicketPurchase;
use App\Models\User;
use App\Services\StadiumBowlService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Partner → Hospitality: a ticketing partner manages its own boxes.
 *
 * Everything is scoped to the partner's own fixtures (404 for anyone
 * else's), every box to the fixture in the URL, and a box sold through TFE
 * belongs to the fan's order, so it cannot be edited, removed or released.
 */
class HospitalityBoxesTest extends TestCase
{
    use RefreshDatabase;

    private function partner(): User
    {
        return User::factory()->partner()->create(['partner_type' => 'ticketing_partner']);
    }

    private function fixture(User $partner, array $attrs = []): Ticket
    {
        return Ticket::create(array_merge([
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
    }

    private function box(Ticket $ticket, array $attrs = []): TicketBox
    {
        $n = $ticket->boxes()->count() + 1;

        return TicketBox::create(array_merge([
            'ticket_id' => $ticket->id, 'code' => (string) $n, 'name' => 'Skybox '.$n,
            'seats' => 8, 'price' => 2000, 'sort_order' => $n,
        ], $attrs));
    }

    private function soldHere(Ticket $ticket, TicketBox $box): TicketPurchase
    {
        $purchase = TicketPurchase::create([
            'user_id' => User::factory()->create()->id,
            'ticket_id' => $ticket->id,
            'tier_name' => 'Hospitality',
            'ticket_box_id' => $box->id,
            'box_name' => $box->name,
            'quantity' => $box->seats,
            'unit_price' => 250,
            'total' => $box->price,
            'currency' => 'USD',
            'reference' => 'MDA-TEST'.$box->id,
            'status' => 'confirmed',
            'paid_with' => 'card',
        ]);
        $box->update(['booked_at' => now(), 'ticket_purchase_id' => $purchase->id]);

        return $purchase;
    }

    public function test_the_page_lists_only_the_partners_own_matches_and_boxes(): void
    {
        $partner = $this->partner();
        $mine = $this->fixture($partner);
        $this->box($mine);
        $theirs = $this->fixture($this->partner(), ['home_team' => 'Ghana']);
        $this->box($theirs, ['name' => 'Their box']);

        // Asking for someone else's match falls back to the partner's own.
        $props = $this->actingAs($partner)
            ->get(route('partner.hospitality.index', ['ticket' => $theirs->id]))
            ->assertOk()
            ->viewData('page')['props'];

        $this->assertSame([$mine->id], array_column($props['fixtures'], 'id'));
        $this->assertSame($mine->id, $props['selectedId']);
        $this->assertSame(['Skybox 1'], array_column($props['boxes'], 'name'));
        $this->assertSame('available', $props['boxes'][0]['status']);
        $this->assertSame(['Skybox 1'], array_column($props['bowl']['boxes'], 'name'), 'The preview is the fan payload.');
    }

    public function test_a_partner_adds_a_box_with_the_next_number(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $this->box($ticket, ['code' => '7', 'name' => 'Skybox 7']);

        $this->actingAs($partner)
            ->post(route('partner.hospitality.store', $ticket), ['name' => 'Chairman\'s Lounge', 'seats' => 12, 'price' => 5400])
            ->assertRedirect(route('partner.hospitality.index', ['ticket' => $ticket->id]));

        $box = TicketBox::where('name', 'Chairman\'s Lounge')->sole();
        $this->assertSame('8', $box->code, 'Codes continue from the highest, never reused.');
        $this->assertSame(12, $box->seats);
        $this->assertSame('5400.00', $box->price);
        $this->assertFalse($box->isBooked());

        // And a fan sees it on the map.
        $bowl = app(StadiumBowlService::class)->forTicket($ticket->fresh());
        $this->assertContains('Chairman\'s Lounge', array_column($bowl['boxes'], 'name'));
    }

    public function test_box_fields_are_validated(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $this->box($ticket, ['name' => 'Skybox 1']);

        $this->actingAs($partner)
            ->post(route('partner.hospitality.store', $ticket), ['name' => 'skybox 1', 'seats' => 0, 'price' => 0])
            ->assertSessionHasErrors(['seats', 'price']);

        $this->actingAs($partner)
            ->post(route('partner.hospitality.store', $ticket), ['name' => 'Skybox 1', 'seats' => 8, 'price' => 100])
            ->assertSessionHasErrors('name');

        $this->actingAs($partner)
            ->post(route('partner.hospitality.store', $ticket), ['name' => 'Big', 'seats' => TicketBox::MAX_SEATS + 1, 'price' => 100])
            ->assertSessionHasErrors('seats');

        $this->assertSame(1, $ticket->boxes()->count());
    }

    public function test_a_match_holds_at_most_the_limit(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);

        for ($i = 0; $i < TicketBox::MAX_PER_FIXTURE; $i++) {
            $this->box($ticket);
        }

        $this->actingAs($partner)
            ->post(route('partner.hospitality.store', $ticket), ['name' => 'One more', 'seats' => 8, 'price' => 100])
            ->assertSessionHasErrors('box');

        $this->assertSame(TicketBox::MAX_PER_FIXTURE, $ticket->boxes()->count());
    }

    public function test_another_partner_cannot_touch_the_boxes(): void
    {
        $owner = $this->partner();
        $ticket = $this->fixture($owner);
        $box = $this->box($ticket);
        $intruder = $this->partner();

        $this->actingAs($intruder)->post(route('partner.hospitality.store', $ticket), ['name' => 'X', 'seats' => 8, 'price' => 1])->assertNotFound();
        $this->actingAs($intruder)->put(route('partner.hospitality.update', [$ticket, $box]), ['name' => 'X', 'seats' => 8, 'price' => 1])->assertNotFound();
        $this->actingAs($intruder)->delete(route('partner.hospitality.destroy', [$ticket, $box]))->assertNotFound();
        $this->actingAs($intruder)->post(route('partner.hospitality.book', [$ticket, $box]))->assertNotFound();

        $this->assertSame('Skybox 1', $box->fresh()->name);
        $this->assertFalse($box->fresh()->isBooked());
    }

    public function test_a_box_of_another_match_is_not_found_under_this_one(): void
    {
        $partner = $this->partner();
        $one = $this->fixture($partner);
        $two = $this->fixture($partner, ['home_team' => 'Uganda']);
        $box = $this->box($two);

        $this->actingAs($partner)->delete(route('partner.hospitality.destroy', [$one, $box]))->assertNotFound();
        $this->assertNotNull($box->fresh());
    }

    public function test_a_partner_edits_and_removes_an_unsold_box(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $box = $this->box($ticket);

        $this->actingAs($partner)
            ->put(route('partner.hospitality.update', [$ticket, $box]), ['name' => 'Skybox 1', 'seats' => 10, 'price' => 2500])
            ->assertRedirect();
        $this->assertSame(10, $box->fresh()->seats);
        $this->assertSame('2500.00', $box->fresh()->price);

        $this->actingAs($partner)->delete(route('partner.hospitality.destroy', [$ticket, $box]))->assertRedirect();
        $this->assertNull($box->fresh());
    }

    public function test_a_box_sold_on_tfe_is_the_fans_order_and_cannot_be_changed(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $box = $this->box($ticket);
        $this->soldHere($ticket, $box);

        $this->actingAs($partner)
            ->put(route('partner.hospitality.update', [$ticket, $box]), ['name' => 'Renamed', 'seats' => 2, 'price' => 1])
            ->assertSessionHasErrors('box');
        $this->actingAs($partner)->delete(route('partner.hospitality.destroy', [$ticket, $box]))->assertSessionHasErrors('box');
        $this->actingAs($partner)->delete(route('partner.hospitality.release', [$ticket, $box]))->assertSessionHasErrors('box');

        $box->refresh();
        $this->assertSame('Skybox 1', $box->name);
        $this->assertTrue($box->isBooked());

        // The partner sees who bought it.
        $props = $this->actingAs($partner)->get(route('partner.hospitality.index'))->viewData('page')['props'];
        $this->assertSame('sold_here', $props['boxes'][0]['status']);
        $this->assertSame('MDA-TEST'.$box->id, $props['boxes'][0]['order']['reference']);
    }

    public function test_marking_booked_elsewhere_and_releasing(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $box = $this->box($ticket);

        $this->actingAs($partner)->post(route('partner.hospitality.book', [$ticket, $box]))->assertRedirect();
        $this->assertSame('booked_elsewhere', $box->fresh()->status());

        // Booked twice: refused.
        $this->actingAs($partner)->post(route('partner.hospitality.book', [$ticket, $box]))->assertSessionHasErrors('box');

        // A fan can no longer book it.
        $this->actingAs(User::factory()->create())
            ->post(route('fan.tickets.buy', $ticket), ['quantity' => 1, 'ticket_box_id' => $box->id])
            ->assertSessionHasErrors('ticket_box_id');

        $this->actingAs($partner)->delete(route('partner.hospitality.release', [$ticket, $box]))->assertRedirect();
        $this->assertSame('available', $box->fresh()->status());
    }

    public function test_copying_brings_names_seats_and_prices_but_not_bookings(): void
    {
        $partner = $this->partner();
        $source = $this->fixture($partner);
        $this->box($source, ['name' => 'Skybox 1', 'seats' => 8, 'price' => 2000]);
        $this->box($source, ['name' => 'Skybox 2', 'seats' => 12, 'price' => 3000, 'booked_at' => now()]);
        $target = $this->fixture($partner, ['home_team' => 'Uganda']);
        $this->box($target, ['name' => 'Skybox 1']);

        $this->actingAs($partner)
            ->post(route('partner.hospitality.copy', $target), ['from_ticket_id' => $source->id])
            ->assertRedirect();

        $boxes = $target->boxes()->get();
        $this->assertSame(['Skybox 1', 'Skybox 2'], $boxes->pluck('name')->all(), 'The existing name is skipped.');
        $copied = $boxes->firstWhere('name', 'Skybox 2');
        $this->assertSame(12, $copied->seats);
        $this->assertSame('3000.00', $copied->price);
        $this->assertFalse($copied->isBooked(), 'Bookings are not copied.');

        // Twice adds nothing.
        $this->actingAs($partner)->post(route('partner.hospitality.copy', $target), ['from_ticket_id' => $source->id]);
        $this->assertSame(2, $target->boxes()->count());
    }

    public function test_copying_only_from_the_partners_own_other_matches(): void
    {
        $partner = $this->partner();
        $target = $this->fixture($partner);
        $foreign = $this->fixture($this->partner(), ['home_team' => 'Ghana']);
        $this->box($foreign);

        $this->actingAs($partner)
            ->post(route('partner.hospitality.copy', $target), ['from_ticket_id' => $foreign->id])
            ->assertSessionHasErrors('from_ticket_id');

        $this->actingAs($partner)
            ->post(route('partner.hospitality.copy', $target), ['from_ticket_id' => $target->id])
            ->assertSessionHasErrors('from_ticket_id');

        $this->assertSame(0, $target->boxes()->count());
    }

    public function test_copying_stops_at_the_limit(): void
    {
        $partner = $this->partner();
        $source = $this->fixture($partner);
        for ($i = 0; $i < 5; $i++) {
            $this->box($source);
        }
        $target = $this->fixture($partner, ['home_team' => 'Uganda']);
        for ($i = 0; $i < TicketBox::MAX_PER_FIXTURE - 2; $i++) {
            $this->box($target, ['name' => 'Lounge '.$i]);
        }

        $this->actingAs($partner)->post(route('partner.hospitality.copy', $target), ['from_ticket_id' => $source->id]);

        $this->assertSame(TicketBox::MAX_PER_FIXTURE, $target->boxes()->count());
    }

    public function test_the_sales_page_says_a_box_was_bought_whole(): void
    {
        $partner = $this->partner();
        $ticket = $this->fixture($partner);
        $box = $this->box($ticket, ['name' => 'Skybox 6', 'seats' => 12]);
        $this->soldHere($ticket, $box);

        $props = $this->actingAs($partner)->get(route('partner.tickets.sales'))->viewData('page')['props'];

        $this->assertSame('Skybox 6 · whole box', $props['sales'][0]['item']);
    }
}
