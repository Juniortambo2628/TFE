<?php

namespace Tests\Feature;

use App\Models\MediaAsset;
use App\Models\Post;
use App\Models\Story;
use App\Models\User;
use App\Services\MediaLibraryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** A stored upload is named for what it is, not for what it was called (Dec 2026). */
class UploadTypeTest extends TestCase
{
    use RefreshDatabase;

    private function gifNamed(string $name): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'gif');
        file_put_contents($path, base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'));

        return new UploadedFile($path, $name, 'text/html', null, true);
    }

    public function test_a_story_and_a_post_keep_the_real_type(): void
    {
        Storage::fake('public');
        $this->actingAs(User::factory()->create());

        foreach (['x.html', 'x.svg'] as $name) {
            $this->post(route('fan.stories.store'), ['media' => $this->gifNamed($name)])->assertSessionHasNoErrors();
            $this->post(route('fan.feed.store'), ['content' => 'hi', 'image' => $this->gifNamed($name)])->assertSessionHasNoErrors();
        }

        $files = Storage::disk('public')->allFiles();
        $this->assertCount(4, $files);
        foreach ($files as $file) {
            $this->assertStringEndsWith('.gif', $file);
        }
        $this->assertStringEndsWith('.gif', Story::first()->media_url);
        $this->assertStringEndsWith('.gif', Post::first()->image_url);
    }

    public function test_the_media_library_keeps_the_real_type(): void
    {
        Storage::fake('public');

        $asset = app(MediaLibraryService::class)->store($this->gifNamed('photo.html'));

        $this->assertInstanceOf(MediaAsset::class, $asset);
        $this->assertStringEndsWith('.gif', $asset->path);
        $this->assertSame('image/gif', $asset->mime);
        $this->assertSame('image', $asset->kind);
    }

    public function test_no_code_names_a_stored_file_from_the_browser(): void
    {
        $bad = [];
        foreach (File::allFiles(app_path()) as $file) {
            if (preg_match('/getClientOriginalExtension\(|getClientOriginalName\(\)(?! \?: basename)/', $file->getContents())) {
                $bad[] = $file->getRelativePathname();
            }
        }

        $this->assertSame([], $bad);
    }

    public function test_quarantine_moves_pages_and_scripted_svgs_only(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $public = Storage::disk('public');
        $public->put('stories/a.html', '<script>1</script>');
        $public->put('posts/b.svg', '<svg onload="x()"></svg>');
        $public->put('settings/logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>');
        $public->put('posts/c.jpg', 'x');

        $this->artisan('tfe:quarantine-uploads --dry-run')->assertSuccessful();
        $this->assertCount(4, $public->allFiles());

        $this->artisan('tfe:quarantine-uploads')->assertSuccessful();
        $this->assertEqualsCanonicalizing(['settings/logo.svg', 'posts/c.jpg'], $public->allFiles());
        Storage::disk('local')->assertExists(['quarantine/stories/a.html', 'quarantine/posts/b.svg']);
    }
}
