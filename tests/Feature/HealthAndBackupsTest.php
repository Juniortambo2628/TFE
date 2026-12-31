<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;
use Okjt\Kit\Backups\BackupService;
use Tests\TestCase;

/** The nightly backup and the admin's health page (/admin/health). */
class HealthAndBackupsTest extends TestCase
{
    use RefreshDatabase;

    private string $storage;

    protected function setUp(): void
    {
        parent::setUp();
        $this->storage = sys_get_temp_dir().'/tfe-backups-'.uniqid();
        $this->app->useStoragePath($this->storage);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->storage);
        parent::tearDown();
    }

    public function test_a_backup_holds_the_accounts_and_restores(): void
    {
        $fan = User::factory()->create(['name' => 'Amina Test']);

        $this->artisan('backups:create --label=scheduled --keep=14')->assertSuccessful();
        $backups = app(BackupService::class);
        $name = $backups->list()[0]['name'];
        $path = $backups->path($name);
        $tables = $backups->manifest($path)['tables'];

        $this->assertSame(User::count(), $tables['users']);
        $this->assertArrayNotHasKey('sessions', $tables);
        $this->assertSame('0600', substr(sprintf('%o', fileperms($path)), -4), 'Only the app’s own account reads it');

        $result = $backups->verify($name);
        $this->assertTrue($result['ok'], (string) $result['error']);

        User::query()->update(['name' => 'Changed by mistake']);
        $backups->restore($name, safetyBackup: false);
        $this->assertSame('Amina Test', $fan->fresh()->name);
    }

    public function test_it_is_made_every_night(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains((string) $e->command, 'backups:create'));

        $this->assertNotNull($event);
        $this->assertSame(['30 3 * * *', 'Africa/Nairobi'], [$event->expression, (string) $event->timezone]);
        $this->assertStringContainsString('--keep=14', $event->command);
    }

    public function test_the_health_page_is_for_admins_and_says_when_the_backup_was_made(): void
    {
        $this->get(route('admin.health'))->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->get(route('admin.health'))->assertForbidden();

        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->get(route('admin.health'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Health', false)
            ->where('report.checks.database.status', 'ok')
            ->where('report.checks.backups.status', 'warning'));

        $this->artisan('backups:create --label=scheduled')->assertSuccessful();
        $this->get(route('admin.health'))->assertInertia(fn (Assert $page) => $page->where('report.checks.backups.status', 'ok'));
    }
}
