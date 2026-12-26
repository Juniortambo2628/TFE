<?php

namespace Tests\Feature\Auth;

use App\Models\LoginHistory;
use App\Models\User;
use App\Models\UserSecuritySetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\SignsWithPasskeys;
use Tests\TestCase;

/**
 * Passkey sign-in, exercised with real ECDSA assertions rather than fixtures.
 *
 * The login route used to answer a bare 204, so Inertia had nothing to navigate
 * to, two-factor was skipped outright, and anything unexpected in the stored
 * passkey surfaced as an unexplained 500.
 */
class WebAuthnLoginTest extends TestCase
{
    use RefreshDatabase, SignsWithPasskeys;

    /**
     * Give the user a passkey and sign a freshly issued challenge with it.
     *
     * @return array{0: string, 1: array<string, mixed>}
     */
    private function passkeyFor(User $user, int $idLength = 32, array $with = []): array
    {
        $authenticator = $this->newAuthenticator(idLength: $idLength);
        $this->givePasskey($user, $authenticator);
        $challenge = $this->getJson('/webauthn/login?email='.$user->email)->json('challenge');

        return [$authenticator['id'], $this->assertion($authenticator, $challenge, $with)];
    }

    public function test_challenge_is_issued_without_an_email(): void
    {
        $this->getJson('/webauthn/login')
            ->assertOk()
            ->assertJsonStructure(['challenge', 'timeout']);
    }

    public function test_passkey_login_redirects_a_fan_to_their_dashboard(): void
    {
        $user = User::factory()->create();
        [, $assertion] = $this->passkeyFor($user);

        $this->post('/webauthn/login', $assertion)
            ->assertRedirect(route('fan.dashboard', absolute: false));

        $this->assertAuthenticatedAs($user);
    }

    public function test_passkey_login_routes_an_admin_to_the_admin_dashboard(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        [, $assertion] = $this->passkeyFor($admin);

        $this->post('/webauthn/login', $assertion)
            ->assertRedirect(route('admin.dashboard'));
    }

    public function test_passkey_login_records_login_history(): void
    {
        $user = User::factory()->create();
        [, $assertion] = $this->passkeyFor($user);

        $this->post('/webauthn/login', $assertion);

        $this->assertDatabaseHas('login_history', [
            'user_id' => $user->id,
            'successful' => true,
        ]);
        $this->assertSame(1, LoginHistory::where('user_id', $user->id)->count());
    }

    public function test_passkey_login_still_demands_the_second_factor(): void
    {
        $user = User::factory()->create();
        UserSecuritySetting::create([
            'user_id' => $user->id,
            'two_factor_enabled' => true,
            'two_factor_secret' => 'ABCDEFGHIJKLMNOP',
        ]);

        [, $assertion] = $this->passkeyFor($user);

        $this->post('/webauthn/login', $assertion)
            ->assertRedirect(route('login.two-factor'));

        $this->assertGuest();
        $this->assertSame($user->id, session('login.id'));
    }

    public function test_a_long_credential_id_still_authenticates(): void
    {
        $user = User::factory()->create();
        [$credId, $assertion] = $this->passkeyFor($user, 200);

        $this->assertGreaterThan(191, strlen($credId));

        $this->post('/webauthn/login', $assertion)->assertRedirect();
        $this->assertAuthenticatedAs($user);
    }

    public function test_a_damaged_stored_key_fails_cleanly(): void
    {
        $user = User::factory()->create();
        [$credId, $assertion] = $this->passkeyFor($user);
        DB::table('passkeys')->where('credential_id', $credId)->update(['credential' => '{"type":"public-key"}']);

        $this->post('/webauthn/login', $assertion)->assertRedirect()->assertSessionHasErrors('passkey');
        $this->assertGuest();

        // The challenge is used up, so ask for another.
        $this->getJson('/webauthn/login');
        $this->postJson('/webauthn/login', $assertion)->assertStatus(422);
    }

    public function test_a_signed_challenge_works_once(): void
    {
        $user = User::factory()->create();
        [, $assertion] = $this->passkeyFor($user);

        $this->post('/webauthn/login', $assertion);
        $this->assertAuthenticatedAs($user);
        auth()->logout();

        $this->post('/webauthn/login', $assertion)->assertSessionHasErrors('passkey');
        $this->getJson('/webauthn/login');
        $this->post('/webauthn/login', $assertion)->assertSessionHasErrors('passkey');
        $this->assertGuest();
    }

    public function test_another_site_or_an_unverified_touch_is_refused(): void
    {
        foreach ([['origin' => 'https://localhost.example.com'], ['flags' => 0x01]] as $with) {
            [, $assertion] = $this->passkeyFor(User::factory()->create(), 32, $with);
            $this->post('/webauthn/login', $assertion)->assertSessionHasErrors('passkey');
            $this->assertGuest();
        }
    }

    public function test_the_package_routes_that_skip_two_factor_are_off(): void
    {
        $this->getJson('/passkeys/login/options')->assertNotFound();
        $this->postJson('/passkeys/login')->assertNotFound();
    }

    public function test_a_forged_assertion_is_rejected_without_a_server_error(): void
    {
        $user = User::factory()->create();
        [, $assertion] = $this->passkeyFor($user);

        $assertion['credential']['response']['signature'] = self::b64u('garbage-signature');

        $this->postJson('/webauthn/login', $assertion)->assertStatus(422);
        $this->assertGuest();
    }

    public function test_an_unknown_credential_is_rejected_without_a_server_error(): void
    {
        $challenge = $this->getJson('/webauthn/login')->json('challenge');

        $this->postJson('/webauthn/login', $this->assertion($this->newAuthenticator(), $challenge))->assertStatus(422);

        $this->assertGuest();
    }
}
