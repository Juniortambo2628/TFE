<?php

namespace Tests\Feature\Fan;

use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class EventDatesTest extends TestCase
{
    use RefreshDatabase;

    private function props(): array
    {
        return $this->actingAs(User::factory()->create())->get(route('fan.events'))
            ->assertOk()->viewData('page')['props'];
    }

    public function test_an_event_is_still_upcoming_on_its_own_day(): void
    {
        Carbon::setTestNow('2027-06-19 15:00:00');
        Event::create(['title' => 'Today', 'description' => 'd', 'date' => '2027-06-19', 'location' => 'Nairobi', 'type' => 'fan_fest']);
        Event::create(['title' => 'Yesterday', 'description' => 'd', 'date' => '2027-06-18', 'location' => 'Nairobi', 'type' => 'fan_fest']);

        $props = $this->props();

        $this->assertSame(['Today'], array_column($props['events'], 'title'));
        $this->assertSame(['Yesterday'], array_column($props['pastEvents'], 'title'));
        $this->assertSame([1, 1], [$props['stats']['upcoming'], $props['stats']['past']]);
    }

    public function test_an_event_says_a_time_only_when_it_has_one(): void
    {
        Carbon::setTestNow('2027-06-01');
        $event = ['description' => 'd', 'date' => '2027-06-19', 'location' => 'Nairobi', 'type' => 'fan_fest'];
        Event::create($event + ['title' => 'No time']);
        Event::create($event + ['title' => 'Timed', 'time' => '18:30:00']);

        $events = collect($this->props()['events'])->keyBy('title');

        $this->assertSame('2027-06-19', $events['No time']['date']);
        $this->assertNull($events['No time']['time']);
        $this->assertSame('18:30', $events['Timed']['time']);
    }
}
