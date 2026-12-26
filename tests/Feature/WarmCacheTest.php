<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WarmCacheTest extends TestCase
{
    use RefreshDatabase;

    public function test_after_warming_the_public_pages_fetch_nothing(): void
    {
        $this->artisan('tfe:warm-cache')->assertSuccessful();

        $sent = count(Http::recorded());
        $this->assertGreaterThan(0, $sent, 'Warming should be what fetches the tournament data.');

        foreach (['/', '/about', '/partners', '/tournaments/euro-2024'] as $path) {
            $this->get($path)->assertOk();
            $this->assertCount($sent, Http::recorded(), "{$path} still made a visitor wait for another site.");
        }
    }

    public function test_a_release_uses_its_own_cache_and_the_shared_locks(): void
    {
        $dir = base_path('bootstrap/cache/app');
        $this->assertDirectoryDoesNotExist($dir);

        try {
            mkdir($dir);
            $file = (require config_path('cache.php'))['stores']['file'];
        } finally {
            rmdir($dir);
        }

        $this->assertSame($dir, $file['path']);
        $this->assertSame(storage_path('framework/cache/data'), $file['lock_path']);
    }
}
