<?php

namespace Tests\Feature;

use App\Models\AnalyticsEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * A background ping that overlaps another request of the same visitor must
 * not write its older copy of the session over the newer one: that is how a
 * planned trip was lost between the planner and sign-up (Dec 2026).
 */
class ReadOnlySessionTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = storage_path('framework/testing/sessions-'.uniqid());
        File::ensureDirectoryExists($this->dir);
        config(['session.driver' => 'file', 'session.files' => $this->dir]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    public function test_a_ping_does_not_overwrite_what_another_request_saved_meanwhile(): void
    {
        $id = str_repeat('a', 40);
        $file = $this->dir.'/'.$id;
        file_put_contents($file, serialize(['_token' => 't']));

        // While the ping is being handled, the hand-off saves the trip.
        $newer = serialize(['_token' => 't', 'planner.trip' => ['intent' => 'book']]);
        AnalyticsEvent::created(fn () => file_put_contents($file, $newer));

        $response = $this->withCredentials()->withCookie(config('session.cookie'), $id)
            ->postJson('/analytics/track', ['event' => 'planner_handoff', 'data' => []]);

        $response->assertOk();
        $this->assertSame($newer, file_get_contents($file));
    }

    public function test_a_ping_never_sets_the_session_cookies(): void
    {
        $response = $this->postJson('/analytics/track', ['event' => 'x']);

        $response->assertOk()
            ->assertCookieMissing(config('session.cookie'))
            ->assertCookieMissing('XSRF-TOKEN');
    }

    public function test_an_ordinary_request_still_saves_its_session(): void
    {
        $this->get('/login')->assertOk()->assertCookie(config('session.cookie'));

        $this->assertNotEmpty(File::files($this->dir));
    }

    public function test_a_ping_still_knows_who_is_signed_in(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/analytics/track', ['event' => 'x'])->assertOk();

        $this->assertDatabaseHas('analytics_events', ['event_name' => 'x', 'user_id' => $user->id]);
    }
}
