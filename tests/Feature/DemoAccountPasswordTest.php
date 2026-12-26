<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoCredentials;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** Seeded accounts do not stay on the documented password on a live site (Dec 2026). */
class DemoAccountPasswordTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_deploy_check_fails_until_a_password_is_configured(): void
    {
        foreach ([null, '', 'password'] as $value) {
            config(['app.demo_account_password' => $value]);
            $this->artisan('tfe:secure-demo-accounts --check')->assertFailed();
        }

        config(['app.demo_account_password' => 'something-long']);
        $this->artisan('tfe:secure-demo-accounts --check')->assertSuccessful();
    }

    public function test_only_accounts_still_on_the_default_are_changed(): void
    {
        $admin = User::factory()->create(['email' => 'admin@tfe.com', 'password' => Hash::make('password')]);
        $changed = User::factory()->create(['email' => 'partner@tfe.com', 'password' => Hash::make('chosen-by-a-person')]);
        $person = User::factory()->create(['email' => 'someone@example.org', 'password' => Hash::make('password')]);
        config(['app.demo_account_password' => 'something-long']);

        $this->artisan('tfe:secure-demo-accounts')->assertSuccessful();

        $this->assertTrue(Hash::check('something-long', $admin->fresh()->password));
        $this->assertTrue(Hash::check('chosen-by-a-person', $changed->fresh()->password));
        $this->assertTrue(Hash::check('password', $person->fresh()->password));
    }

    public function test_every_seeded_account_is_listed(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame([], User::whereNotIn('email', DemoCredentials::EMAILS)->pluck('email')->all());
    }
}
