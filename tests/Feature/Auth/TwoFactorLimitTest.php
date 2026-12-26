<?php

namespace Tests\Feature\Auth;

use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Models\User;
use App\Services\TwoFactorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

/** Two-factor codes cannot be guessed one after another (Dec 2026). */
class TwoFactorLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_challenge_locks_after_five_wrong_codes_even_from_a_new_session(): void
    {
        $user = User::factory()->create();
        $secret = (new Google2FA)->generateSecretKey();
        app(TwoFactorService::class)->enable($user, $secret);
        $right = fn () => (new Google2FA)->getCurrentOtp($secret);

        for ($i = 0; $i < TwoFactorChallengeController::MAX_ATTEMPTS; $i++) {
            $this->withSession(['login.id' => $user->id])
                ->post(route('login.two-factor'), ['code' => 'wrong!'])->assertSessionHasErrors('code');
        }

        $this->flushSession();
        $this->withSession(['login.id' => $user->id])
            ->post(route('login.two-factor'), ['code' => $right()])->assertSessionHasErrors('code');
        $this->assertGuest();

        $this->travel(TwoFactorChallengeController::LOCK_SECONDS + 1)->seconds();
        $code = (new Google2FA)->oathTotp($secret, (int) floor(time() / 30));
        $this->withSession(['login.id' => $user->id])->post(route('login.two-factor'), ['code' => $code]);
        $this->assertAuthenticatedAs($user);
    }

    public function test_sign_up_and_reset_forms_are_limited(): void
    {
        foreach (['register' => 20, 'register/institution' => 20, 'forgot-password' => 10, 'reset-password' => 10, 'webauthn/login' => 20, 'check-email' => 30] as $uri => $limit) {
            for ($i = 0; $i < $limit; $i++) {
                $this->assertNotSame(429, $this->postJson('/'.$uri, [])->status(), $uri);
            }
            $this->postJson('/'.$uri, [])->assertStatus(429);
        }
    }
}
