<?php

namespace Tests\Feature;

use App\Models\Listing;
use App\Models\SiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

/** The deploy stops when it would remove a picture that saved content uses. */
class CheckRemovedAssetsTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/tfe-assets-'.Str::random(8);
        foreach (['kept.jpg', 'old photo.jpg'] as $file) {
            $this->putFile("live/assets/img/{$file}");
        }
        $this->putFile('new/assets/img/kept.jpg');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);

        parent::tearDown();
    }

    private function putFile(string $path): void
    {
        File::ensureDirectoryExists(dirname("{$this->dir}/{$path}"));
        File::put("{$this->dir}/{$path}", 'x');
    }

    private function check(string $live = 'live')
    {
        return $this->artisan('tfe:check-removed-assets', [
            'live' => "{$this->dir}/{$live}",
            '--new' => "{$this->dir}/new",
        ]);
    }

    private function saveSetting(string $value): void
    {
        SiteSetting::create(['key' => 'page_hero_about_background', 'value' => $value]);
    }

    public function test_it_passes_when_nothing_saved_uses_a_removed_file(): void
    {
        $this->saveSetting('/assets/img/kept.jpg');

        $this->check()->expectsOutputToContain('1 asset file(s) removed')->assertSuccessful();
    }

    public function test_it_fails_on_a_setting_that_uses_a_removed_file(): void
    {
        $this->saveSetting('/assets/img/old photo.jpg');

        $this->check()
            ->expectsOutputToContain('site_settings.value still uses assets/img/old photo.jpg')
            ->assertFailed();
    }

    public function test_it_reads_encoded_addresses_and_other_tables(): void
    {
        Listing::factory()->create(['hero_image' => 'https://example.test/assets/img/old%20photo.jpg']);

        $this->check()->expectsOutputToContain('listings.hero_image')->assertFailed();
    }

    public function test_it_reads_paths_inside_json(): void
    {
        $listing = Listing::factory()->create();
        DB::table('listings')->where('id', $listing->id)
            ->update(['description' => json_encode(['image' => '/assets/img/old photo.jpg'])]);

        $this->check()->expectsOutputToContain('listings.description')->assertFailed();
    }

    public function test_a_path_that_was_already_broken_does_not_stop_a_deploy(): void
    {
        $this->saveSetting('/assets/img/never-existed.jpg');

        $this->check()->assertSuccessful();
    }

    public function test_a_first_deploy_has_nothing_to_compare_with(): void
    {
        $this->check('nothing-here')->assertSuccessful();
    }
}
