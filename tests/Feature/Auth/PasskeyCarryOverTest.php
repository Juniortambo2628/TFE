<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\SignsWithPasskeys;
use Tests\TestCase;

/** Passkeys registered with the old package still sign in (Dec 2026). */
class PasskeyCarryOverTest extends TestCase
{
    use RefreshDatabase, SignsWithPasskeys;

    private function oldPasskey(User $user, array $authenticator, array $with = []): void
    {
        DB::table('webauthn_credentials')->insert($with + [
            'id' => $authenticator['id'],
            'authenticatable_type' => User::class,
            'authenticatable_id' => $user->id,
            'user_id' => $authenticator['handle'],
            'counter' => 4,
            'rp_id' => 'localhost',
            'origin' => 'http://localhost',
            'aaguid' => '00000000-0000-0000-0000-000000000000',
            'public_key' => Crypt::encryptString(openssl_pkey_get_details($authenticator['key'])['key']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function migrateAgain(): void
    {
        $migration = require database_path('migrations/2026_12_26_000001_create_passkeys_table.php');
        DB::table('passkeys')->delete();
        // Only the copying: MySQL ends the test's transaction on CREATE TABLE.
        (fn () => $this->carryOver())->call($migration);
    }

    public function test_old_passkeys_of_both_kinds_sign_in(): void
    {
        foreach (['ec', 'rsa'] as $type) {
            $user = User::factory()->create();
            $authenticator = $this->newAuthenticator($type);
            // MySQL can hold the handle with dashes.
            $dashed = preg_replace('/^(.{8})(.{4})(.{4})(.{4})(.{12})$/', '$1-$2-$3-$4-$5', $authenticator['handle']);
            $this->oldPasskey($user, $authenticator, $type === 'rsa' ? ['user_id' => $dashed, 'alias' => 'Work laptop'] : []);
            $this->migrateAgain();

            $challenge = $this->getJson('/webauthn/login')->json('challenge');
            $this->post('/webauthn/login', $this->assertion($authenticator, $challenge, ['counter' => 5]))->assertSessionHasNoErrors();

            $this->assertAuthenticatedAs($user);
            $this->assertSame($type === 'rsa' ? 'Work laptop' : 'Passkey', $user->passkeys()->sole()->name);
            auth()->logout();
        }
    }

    public function test_the_use_count_is_kept_so_a_copied_key_is_still_noticed(): void
    {
        $user = User::factory()->create();
        $authenticator = $this->newAuthenticator();
        $this->oldPasskey($user, $authenticator);
        $this->migrateAgain();

        $challenge = $this->getJson('/webauthn/login')->json('challenge');
        $this->post('/webauthn/login', $this->assertion($authenticator, $challenge, ['counter' => 4]))->assertSessionHasErrors('passkey');
        $this->assertGuest();
    }

    public function test_what_could_not_sign_in_before_is_left_behind(): void
    {
        $user = User::factory()->create();
        $this->oldPasskey($user, $this->newAuthenticator(), ['public_key' => 'not-readable']);
        $this->oldPasskey($user, $this->newAuthenticator(), ['disabled_at' => now()]);
        $this->oldPasskey($user, $this->newAuthenticator(), ['authenticatable_id' => 9999]);
        $this->migrateAgain();

        $this->assertSame(0, DB::table('passkeys')->count());
        $this->assertSame(3, DB::table('webauthn_credentials')->count());
    }
}
