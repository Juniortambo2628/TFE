<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Message;
use App\Models\Story;
use App\Models\Tribe;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/** People see each other's public details only (Dec 2026). */
class UserPrivacyTest extends TestCase
{
    use RefreshDatabase;

    /** Columns that may travel with a user attached to something else. */
    private const PUBLIC = [
        'id', 'name', 'avatar', 'cover_image', 'bio', 'team_support', 'account_type',
        'is_partner', 'partner_type', 'verification_status', 'company_name', 'services_offered',
        'created_at', 'updated_at',
    ];

    public function test_every_user_column_is_either_public_or_hidden(): void
    {
        $this->assertEqualsCanonicalizing(
            Schema::getColumnListing('users'),
            [...self::PUBLIC, ...(new User)->getHidden()],
        );
    }

    public function test_a_message_does_not_carry_the_senders_details(): void
    {
        $sender = User::factory()->create(['email' => 'sender@private.test', 'google_id' => 'g-123456']);
        $fan = User::factory()->create(['email' => 'me@own.test']);
        Message::create(['user_id' => $fan->id, 'sender_id' => $sender->id, 'subject' => 'Hi', 'body' => 'x', 'is_read' => false]);

        $page = $this->actingAs($fan->fresh())->get(route('fan.communication'))->viewData('page')['props'];

        $this->assertSame($sender->name, $page['auth']['messages'][0]['sender']['name']);
        $this->assertStringNotContainsString('sender@private.test', json_encode($page));
        $this->assertStringNotContainsString('g-123456', json_encode($page));
        // Their own record still has what the menus and forms read.
        $this->assertSame('me@own.test', $page['auth']['user']['email']);
        $this->assertArrayHasKey('is_admin', $page['auth']['user']);
        $this->assertArrayNotHasKey('google_id', $page['auth']['user']);
    }

    public function test_another_fans_profile_and_preview_leave_out_email_and_consents(): void
    {
        $other = User::factory()->create(['email' => 'other@private.test']);
        $fan = User::factory()->create();

        $this->actingAs($fan)->getJson(route('fan.follow.preview', $other))->assertOk()->assertJsonMissingPath('email');

        $props = $this->get(route('fan.profile.user', $other))->viewData('page')['props'];
        $this->assertStringNotContainsString('other@private.test', json_encode($props));
        $this->assertArrayNotHasKey('marketing_consent', $props['profile']);

        $own = $this->get(route('fan.profile'))->viewData('page')['props']['profile'];
        $this->assertSame($fan->email, $own['email']);
        $this->assertArrayHasKey('marketing_consent', $own);
    }

    public function test_an_outsider_cannot_message_an_invite_only_tribe(): void
    {
        [$owner, $outsider] = User::factory()->count(2)->create()->all();
        $tribe = Tribe::create(['name' => 'Secret Crew', 'description' => 'x', 'privacy' => 'invite_only', 'created_by' => $owner->id]);
        $tribe->addMember($owner);
        $story = Story::create(['user_id' => $outsider->id, 'media_url' => '/x.jpg', 'media_type' => 'image']);
        $share = fn (string $type, int $id) => $this->post(route('fan.share'), [
            'share_type' => 'story', 'share_id' => $story->id, 'recipients' => [['type' => $type, 'id' => $id]],
        ]);

        $this->actingAs($outsider);
        $share('tribe', $tribe->id)->assertSessionHas('shareResponse', fn ($r) => $r['messages_sent'] === 0
            && ! str_contains(implode(' ', $r['errors']), 'Secret Crew'));
        $this->assertSame(0, Message::count());

        // A failure is explained without the system's own error text.
        $share('user', 999999)->assertSessionHasErrors(['share' => 'That could not be shared. Please try again.']);

        $tribe->addMember($outsider);
        $share('tribe', $tribe->id);
        $this->assertSame(1, Message::count());
    }

    public function test_an_expired_story_is_closed_to_everyone_but_its_author(): void
    {
        [$author, $fan] = User::factory()->count(2)->create()->all();
        $story = Story::create(['user_id' => $author->id, 'media_url' => '/x.jpg', 'media_type' => 'image']);

        $this->actingAs($fan)->getJson(route('fan.stories.replies', $story))->assertOk();
        $this->travel(25)->hours();
        $this->getJson(route('fan.stories.replies', $story))->assertNotFound();
        $this->post(route('fan.stories.reply', $story), ['content' => 'x'])->assertNotFound();
        $this->post(route('fan.stories.view', $story))->assertNotFound();
        $this->actingAs($author)->getJson(route('fan.stories.replies', $story))->assertOk();
    }

    public function test_only_the_author_can_link_a_story(): void
    {
        [$author, $fan] = User::factory()->count(2)->create()->all();
        $make = fn (User $u) => Story::create(['user_id' => $u->id, 'media_url' => '/x.jpg', 'media_type' => 'image']);
        [$theirs, $mine] = [$make($author), $make($fan)];

        $this->actingAs($fan)->post(route('fan.stories.link', $theirs), ['linked_story_id' => $mine->id])->assertForbidden();
        $this->assertNull($theirs->fresh()->linked_story_id);
    }

    public function test_an_announcement_is_text(): void
    {
        Announcement::create(['title' => 'T', 'type' => 'info', 'is_active' => true,
            'content' => '<p>Gates &amp; times</p><img src=x onerror=alert(1)>Line two']);

        $shown = $this->actingAs(User::factory()->create())->get(route('fan.communication'))
            ->viewData('page')['props']['announcements'][0]['content'];

        $this->assertSame("Gates & times\nLine two", $shown);
        $this->assertStringNotContainsString('dangerouslySetInnerHTML', file_get_contents(resource_path('js/Pages/Fan/Communication.jsx')));
    }

    public function test_public_forms_are_limited(): void
    {
        $contact = ['name' => 'a', 'email' => 'a@example.com', 'subject' => 's', 'message' => 'm'];
        for ($i = 0; $i < 5; $i++) {
            $this->post('/contact', $contact)->assertRedirect();
        }
        $this->post('/contact', $contact)->assertStatus(429);

        $this->postJson('/analytics/track', ['event' => 'planner_open', 'data' => ['a' => 1]])->assertOk();
        $this->postJson('/analytics/track', ['event' => 'x', 'data' => ['a' => str_repeat('z', 3000)]])->assertUnprocessable();
        $this->postJson('/analytics/track', ['event' => str_repeat('x', 65)])->assertUnprocessable();

        $this->post('/testimonials', ['name' => 'a', 'content' => 'b', 'rating' => 5])->assertNotFound();
    }
}
