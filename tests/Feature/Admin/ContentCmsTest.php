<?php

namespace Tests\Feature\Admin;

use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * The CMS behind the public section pages' hero bands: config defaults +
 * SiteSetting overrides, with pictures edited as uploads rather than typed
 * file paths.
 */
class ContentCmsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    public function test_the_content_page_ships_defaults_for_every_editor(): void
    {
        $props = $this->actingAs($this->admin())
            ->get(route('admin.content'))
            ->assertOk()
            ->viewData('page')['props'];

        // Hero defaults drive the placeholder + preview when nothing is saved.
        $this->assertArrayHasKey('about', $props['heroDefaults']);
        $this->assertSame(config('site_pages.about.title'), $props['heroDefaults']['about']['title']);
    }

    public function test_an_image_setting_is_saved_as_an_upload_not_a_typed_path(): void
    {
        Storage::fake('public');

        $this->actingAs($this->admin())->post(route('admin.content.settings.update'), [
            'key' => 'page_hero_about_background',
            'type' => 'image',
            'group' => 'page_hero',
            'value' => UploadedFile::fake()->image('hero.jpg', 1920, 800),
        ])->assertRedirect();

        $saved = SiteSetting::get('page_hero_about_background');

        // Stored under /storage, and root-relative so it resolves from any
        // route — a bare `assets/...` would 404 under /admin.
        $this->assertStringStartsWith('/storage/', $saved);
        $this->assertNotEmpty(Storage::disk('public')->allFiles('assets/uploads'));
    }

    public function test_an_svg_upload_is_refused(): void
    {
        Storage::fake('public');

        $this->actingAs($this->admin())->post(route('admin.content.settings.update'), [
            'key' => 'page_hero_about_background',
            'type' => 'image',
            'group' => 'page_hero',
            'value' => UploadedFile::fake()->createWithContent(
                'evil.svg',
                '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
            ),
        ])->assertSessionHasErrors('value');

        $this->assertNull(SiteSetting::get('page_hero_about_background'));
    }

    public function test_clearing_an_image_setting_falls_back_to_the_config_default(): void
    {
        SiteSetting::set('page_hero_about_background', '/storage/custom.jpg', 'image', 'page_hero');

        $this->actingAs($this->admin())->post(route('admin.content.settings.update'), [
            'key' => 'page_hero_about_background',
            'type' => 'image',
            'group' => 'page_hero',
            'value' => '',
        ])->assertRedirect();

        $hero = $this->get(route('about'))->viewData('page')['props']['hero'];

        $this->assertSame(config('site_pages.about.background'), $hero['background']);
    }
}
