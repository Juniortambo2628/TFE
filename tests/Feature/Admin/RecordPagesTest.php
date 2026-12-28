<?php

namespace Tests\Feature\Admin;

use App\Models\Ad;
use App\Models\Announcement;
use App\Models\ContactMessage;
use App\Models\Event;
use App\Models\Message;
use App\Models\News;
use App\Models\PartnerProfile;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The admin's record pages on the kit layout (Dec 2026): editing a record
 * from the dialog, and lists that search and page on the server.
 */
class RecordPagesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($this->admin);
    }

    private function props(string $route, array $query = []): array
    {
        return $this->get(route($route, $query))->assertOk()->viewData('page')['props'];
    }

    /** The dialog sends a POST with `_method: put`, since it may carry a file. It answered 405. */
    public function test_a_record_is_edited_and_keeps_its_picture(): void
    {
        $news = News::create(['title' => 'Old', 'content' => 'Text', 'image' => 'news/a.webp', 'category' => 'Teams']);
        $event = Event::create(['title' => 'Old', 'description' => 'Text', 'date' => now()->addWeek(), 'time' => '18:00', 'location' => 'Nairobi', 'type' => 'fan_fest', 'image' => 'events/a.webp']);
        $ad = Ad::create(['title' => 'Old', 'ad_type' => 'feed', 'image_url' => '/storage/ads/a.webp']);

        $this->post(route('admin.news.update', $news), ['_method' => 'put', 'title' => 'New', 'content' => 'Text', 'category' => 'Teams', 'image' => ''])->assertSessionHasNoErrors()->assertRedirect();
        $this->post(route('admin.events.update', $event), ['_method' => 'put', 'title' => 'New', 'description' => 'Text', 'date' => now()->addWeek()->toDateString(), 'time' => '18:00', 'location' => 'Nairobi', 'type' => 'fan_fest', 'image' => ''])->assertSessionHasNoErrors()->assertRedirect();
        $this->post(route('admin.ads.update', $ad), ['_method' => 'put', 'title' => 'New', 'ad_type' => 'feed', 'image' => ''])->assertSessionHasNoErrors()->assertRedirect();

        $this->assertSame(['New', 'news/a.webp'], [$news->refresh()->title, $news->image]);
        $this->assertSame(['New', 'events/a.webp'], [$event->refresh()->title, $event->image]);
        $this->assertSame(['New', '/storage/ads/a.webp'], [$ad->refresh()->title, $ad->image_url]);
    }

    public function test_lists_search_the_whole_table_and_not_one_page_of_it(): void
    {
        foreach (range(1, 25) as $i) {
            Announcement::create(['title' => "Notice {$i}", 'content' => 'Text', 'type' => 'info', 'is_active' => $i > 5]);
            News::create(['title' => "Story {$i}", 'content' => 'Text', 'category' => $i > 5 ? 'Teams' : null]);
        }

        $props = $this->props('admin.announcements');
        $this->assertCount(20, $props['announcements']['data']);
        $this->assertSame(['all' => 25, 'shown' => 20, 'hidden' => 5], $props['counts']);
        // Whichever page it is on.
        $this->assertSame(['Notice 25'], array_column($this->props('admin.announcements', ['search' => 'Notice 25'])['announcements']['data'], 'title'));
        $this->assertSame(['Notice 3'], array_column($this->props('admin.announcements', ['search' => 'Notice 3'])['announcements']['data'], 'title'));
        $this->assertSame(5, $this->props('admin.announcements', ['status' => 'hidden'])['announcements']['total']);

        // A story with no category is under General.
        $this->assertSame(5, $this->props('admin.news.index', ['category' => 'General'])['news']['total']);
        $this->assertSame(['Story 7'], array_column($this->props('admin.news.index', ['search' => 'Story 7'])['news']['data'], 'title'));
    }

    public function test_the_inbox_pages_over_both_kinds_of_message(): void
    {
        // All in the same second: the pages must still not repeat or skip one.
        $this->freezeTime();
        $fan = User::factory()->create(['name' => 'Amina Fan']);
        foreach (range(1, 15) as $i) {
            ContactMessage::create(['name' => "Visitor {$i}", 'email' => "v{$i}@example.com", 'subject' => 'Question', 'message' => 'Hello']);
            Message::create(['user_id' => $this->admin->id, 'sender_id' => $fan->id, 'subject' => "Note {$i}", 'body' => 'Hello', 'is_read' => false]);
        }
        // Somebody else's.
        Message::create(['user_id' => $fan->id, 'sender_id' => $this->admin->id, 'subject' => 'To the fan', 'body' => 'Hi', 'is_read' => false]);

        $first = $this->props('admin.messages');
        $second = $this->props('admin.messages', ['page' => 2]);
        $rows = [...$first['messages']['data'], ...$second['messages']['data']];

        $this->assertCount(20, $first['messages']['data']);
        $this->assertCount(30, array_unique(array_map(fn ($r) => $r['source'].$r['id'], $rows)));
        $this->assertSame(['external' => 15, 'internal' => 15], collect($rows)->countBy('source')->sortKeys()->all());
        $this->assertSame(30, $first['stats']['unread']);
        $this->assertSame(['Note 4'], array_column($this->props('admin.messages', ['search' => 'Note 4'])['messages']['data'], 'subject'));
        $this->assertSame(['To Amina Fan'], array_column($this->props('admin.messages', ['box' => 'sent'])['messages']['data'], 'person'));
    }

    public function test_feed_posts_are_found_by_author_and_by_who_can_see_them(): void
    {
        $amina = User::factory()->create(['name' => 'Amina Fan']);
        $joseph = User::factory()->create(['name' => 'Joseph Fan']);
        Post::create(['user_id' => $amina->id, 'content' => 'Off to Nairobi', 'visibility' => 'public']);
        Post::create(['user_id' => $joseph->id, 'content' => 'Just us', 'visibility' => 'friends']);

        $this->assertSame(['Off to Nairobi'], array_column($this->props('admin.posts.index', ['search' => 'amina'])['posts']['data'], 'content'));
        $this->assertSame(['Just us'], array_column($this->props('admin.posts.index', ['visibility' => 'friends'])['posts']['data'], 'content'));

        $this->actingAs($amina)->get(route('admin.posts.index'))->assertForbidden();
    }

    public function test_an_emptied_partner_field_is_emptied_and_an_unsent_one_is_kept(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $profile = PartnerProfile::create(['user_id' => $partner->id, 'slug' => 'acme', 'display_name' => 'Acme', 'tagline' => 'Old line', 'about' => 'About us', 'theme_accent' => '#112233', 'is_public' => true]);

        $this->put(route('admin.partners.update', $partner), ['display_name' => '', 'tagline' => ''])->assertSessionHasNoErrors();

        $profile->refresh();
        $this->assertNull($profile->tagline);
        $this->assertSame('About us', $profile->about);
        // A page always needs a name.
        $this->assertSame('Acme', $profile->display_name);
        $this->assertTrue($profile->is_public);
    }
}
