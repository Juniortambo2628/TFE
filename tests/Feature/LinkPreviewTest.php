<?php

namespace Tests\Feature;

use App\Models\LearningResource;
use App\Models\Listing;
use App\Models\PartnerProfile;
use App\Models\Tribe;
use App\Models\User;
use App\Support\LinkPreview;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * What a shared link shows (App\Support\LinkPreview): WhatsApp and the rest
 * read the server's HTML and never run the page's JavaScript.
 */
class LinkPreviewTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, string> the page's head: `title`, `canonical` and every named meta tag */
    private function tags(TestResponse $response): array
    {
        $dom = new \DOMDocument;
        @$dom->loadHTML('<?xml encoding="utf-8"?>'.$response->getContent());
        $out = ['title' => $dom->getElementsByTagName('title')->item(0)->textContent];
        foreach ($dom->getElementsByTagName('meta') as $meta) {
            $name = $meta->getAttribute('property') ?: $meta->getAttribute('name');
            if ($name !== '') {
                $this->assertArrayNotHasKey($name, $out, "{$name} is written once");
                $out[$name] = $meta->getAttribute('content');
            }
        }
        foreach ($dom->getElementsByTagName('link') as $link) {
            if ($link->getAttribute('rel') === 'canonical') {
                $out['canonical'] = $link->getAttribute('href');
            }
        }

        return $out;
    }

    public function test_each_public_page_has_its_own_title_words_and_picture(): void
    {
        $titles = [
            'index' => 'Plan your football trip', 'about' => 'About', 'features' => 'Features', 'services' => 'Services',
            'news' => 'News', 'contact' => 'Contact', 'community.tribes' => 'Tribes', 'learn.index' => 'Learning Hub',
            'partners.index' => 'Partners',
        ];
        $descriptions = [];

        foreach ($titles as $route => $title) {
            $head = $this->tags($this->get(route($route))->assertOk());

            $this->assertSame("{$title} - The Football Experience", $head['title'], $route);
            $this->assertSame($head['title'], $head['og:title'], $route);
            $this->assertSame($head['description'], $head['og:description'], $route);
            $this->assertSame(url(LinkPreview::IMAGE), $head['og:image'], $route);
            $this->assertSame(rtrim(route($route), '/'), $head['og:url'], $route);
            $descriptions[] = $head['description'];
        }

        $this->assertCount(count($titles), array_unique($descriptions), 'every page describes itself');
        $this->assertNotContains('', $descriptions);
    }

    public function test_the_shared_picture_is_there_in_the_size_the_page_says(): void
    {
        [$width, $height, $type] = getimagesize(public_path(LinkPreview::IMAGE));

        $this->assertSame([1200, 630, IMAGETYPE_JPEG], [$width, $height, $type]);
        $this->assertLessThan(300 * 1024, filesize(public_path(LinkPreview::IMAGE)));
    }

    public function test_the_audience_and_tournament_pages_name_themselves(): void
    {
        $this->assertSame(config('landing_v2.walkthroughs.schools.title').' - The Football Experience', $this->tags($this->get('/for-schools'))['og:title']);

        $slug = config('tournaments.tournaments.afcon_2027.slug');
        $head = $this->tags($this->get(route('tournaments.show', $slug))->assertOk());
        $this->assertSame(config('tournaments.tournaments.afcon_2027.name').' - The Football Experience', $head['og:title']);
        $this->assertNotSame('', $head['og:description']);
    }

    public function test_a_partner_a_listing_and_a_resource_show_their_own_words(): void
    {
        $partner = User::factory()->partner()->create(['partner_type' => 'airline']);
        PartnerProfile::create([
            'user_id' => $partner->id, 'slug' => 'simba-air', 'display_name' => 'Simba "Air" & Co', 'tagline' => 'Fly <b>to</b> the match',
            'hero_image' => 'https://cdn.example.com/simba.jpg', 'is_public' => true, 'published_at' => now(),
        ]);
        $listing = Listing::factory()->create([
            'publisher_type' => User::class, 'publisher_id' => $partner->id, 'moderation_status' => 'approved', 'is_active' => true,
            'name' => 'Group Stage Weekend', 'description' => str_repeat('Two nights in Nairobi. ', 30), 'hero_image' => '/storage/listings/a.webp',
        ]);

        $hub = $this->tags($this->get(route('partners.hub', 'simba-air'))->assertOk());
        $this->assertSame('Simba "Air" & Co - The Football Experience', $hub['og:title']);
        $this->assertSame('Fly to the match', $hub['og:description']);
        $this->assertSame('https://cdn.example.com/simba.jpg', $hub['og:image']);
        $this->assertArrayNotHasKey('og:image:width', $hub, 'the size is only known for our own picture');

        $page = $this->tags($this->get(route('listings.show', $listing))->assertOk());
        $this->assertSame('Group Stage Weekend - The Football Experience', $page['og:title']);
        $this->assertStringStartsWith('Two nights in Nairobi.', $page['og:description']);
        $this->assertLessThanOrEqual(201, mb_strlen($page['og:description']));
        $this->assertSame(url('/storage/listings/a.webp'), $page['og:image']);

        $resource = LearningResource::create([
            'title' => 'Safer sessions', 'slug' => 'safer-sessions', 'summary' => 'What to check first.', 'category' => array_key_first(LearningResource::CATEGORIES),
            'audience' => array_key_first(LearningResource::AUDIENCES), 'body' => 'Text', 'is_published' => true, 'published_at' => now(),
        ]);
        $learn = $this->tags($this->get(route('learn.show', $resource->slug))->assertOk());
        $this->assertSame('Safer sessions - The Football Experience', $learn['og:title']);
        $this->assertSame('What to check first.', $learn['og:description']);
    }

    public function test_an_invite_only_tribe_or_an_unpublished_listing_says_nothing(): void
    {
        $make = fn (string $privacy, string $name) => Tribe::create([
            'name' => $name, 'description' => "About {$name}", 'privacy' => $privacy,
            'created_by' => User::factory()->create()->id, 'tournament_id' => 'afcon_2027',
        ]);
        $open = $make('public', 'Harambee Road Crew');
        $hidden = $make('invite_only', 'Quiet Circle');
        $draft = Listing::factory()->create(['name' => 'Unreleased Trip', 'moderation_status' => 'draft', 'is_active' => true]);

        $this->assertSame('About Harambee Road Crew', $this->tags($this->get(route('community.tribes.show', $open->slug)))['og:description']);
        $this->get(route('community.tribes.show', $hidden->slug))->assertNotFound()->assertDontSee('Quiet Circle');
        $this->get(route('listings.show', $draft))->assertNotFound()->assertDontSee('Unreleased Trip');
    }

    public function test_a_private_page_gets_the_general_words_and_no_address(): void
    {
        $reset = $this->get(route('password.reset', ['token' => 'secret-token', 'email' => 'fan@example.com']))->assertOk();
        $this->assertGeneral($this->tags($reset));

        $fan = User::factory()->create(['name' => 'Wanjiru Private']);
        $head = $this->tags($this->actingAs($fan)->get(route('fan.dashboard'))->assertOk());
        $this->assertGeneral($head);
        $this->assertSame(config('app.name'), $head['title'], 'the tab reads as before');
    }

    private function assertGeneral(array $head): void
    {
        $this->assertSame('The Football Experience', $head['og:title']);
        $this->assertSame(config('landing_v2.hero.tagline'), $head['og:description']);
        $this->assertArrayNotHasKey('og:url', $head);
        $this->assertArrayNotHasKey('canonical', $head);
    }

    public function test_a_picture_that_is_not_an_address_on_the_web_falls_back(): void
    {
        foreach (['javascript:alert(1)', 'data:image/png;base64,AA', '//evil.example/x.png', '/logo.svg', 'assets/x.jpg', null] as $image) {
            $page = ['component' => 'PartnerHub', 'props' => ['profile' => ['display_name' => 'X', 'hero_image' => $image]]];
            $this->assertSame(url(LinkPreview::IMAGE), LinkPreview::for($page, request())['image'], (string) $image);
        }
    }
}
