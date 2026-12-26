<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\SignsWithPasskeys;
use Tests\TestCase;

/**
 * Sprint 68 — the confirm screen offers a passkey, and a Google sign-up is
 * told how to get past it rather than facing a password it never set.
 */
class PasskeyConfirmTest extends TestCase
{
    use RefreshDatabase, SignsWithPasskeys;

    public function test_the_confirm_screen_says_when_a_social_signup_has_no_password(): void
    {
        $fan = User::factory()->create(['google_id' => 'g-123']);

        $props = $this->actingAs($fan)->get(route('password.confirm'))->assertOk()->viewData('page')['props'];

        $this->assertTrue($props['socialOnly']);
        $this->assertFalse($props['hasPasskey']);
    }

    public function test_passkey_options_are_for_the_signed_in_user_only(): void
    {
        $this->get(route('passkey.confirm.options'))->assertRedirect(route('login'));

        $this->actingAs(User::factory()->create())
            ->getJson(route('passkey.confirm.options'))
            ->assertOk()
            ->assertJsonStructure(['challenge']);
    }

    public function test_a_bad_assertion_does_not_confirm_the_session(): void
    {
        $fan = User::factory()->create();

        $this->actingAs($fan)->post(route('passkey.confirm'), ['credential' => ['id' => 'nope', 'rawId' => 'nope', 'type' => 'public-key', 'response' => []]]);

        $this->assertNull(session('auth.password_confirmed_at'));
        $this->assertAuthenticatedAs($fan);
    }

    /** A passkey of $owner's, signing the challenge the CONFIRM endpoint gives $signedIn. */
    private function assertionFor(User $owner, User $signedIn): array
    {
        $authenticator = $this->newAuthenticator();
        $this->givePasskey($owner, $authenticator);

        return $this->assertion($authenticator, $this->actingAs($signedIn)->getJson(route('passkey.confirm.options'))->json('challenge'));
    }

    public function test_the_fans_own_passkey_confirms_the_session(): void
    {
        $fan = User::factory()->create();
        $assertion = $this->assertionFor($fan, $fan);

        $this->actingAs($fan)->post(route('passkey.confirm'), $assertion)->assertRedirect();

        $this->assertNotNull(session('auth.password_confirmed_at'));
        $this->assertAuthenticatedAs($fan);
    }

    public function test_someone_elses_passkey_neither_confirms_nor_switches_the_account(): void
    {
        $fan = User::factory()->create();
        $other = User::factory()->create();
        $assertion = $this->assertionFor($other, $fan);

        $this->actingAs($fan)->post(route('passkey.confirm'), $assertion);

        $this->assertNull(session('auth.password_confirmed_at'));
        $this->assertAuthenticatedAs($fan);
    }
}
