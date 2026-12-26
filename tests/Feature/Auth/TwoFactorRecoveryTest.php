<?php

namespace Tests\Feature\Auth;

use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Models\LoginHistory;
use App\Models\User;
use App\Models\UserSecuritySetting;
use App\Services\TwoFactorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

/** A lost phone does not lock the account, and every role lands at home (Dec 2026). */
class TwoFactorRecoveryTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{User, string, string[]} */
    private function withTwoFactor(array $attributes = []): array
    {
        $user = User::factory()->create($attributes);
        $secret = (new Google2FA)->generateSecretKey();

        return [$user, $secret, app(TwoFactorService::class)->enable($user, $secret)];
    }

    private function challenge(User $user, array $data)
    {
        auth()->logout();
        $this->flushSession();

        return $this->withSession(['login.id' => $user->id])->post(route('login.two-factor'), $data);
    }

    public function test_setting_up_shows_the_codes_once(): void
    {
        $user = User::factory()->create();
        $secret = (new Google2FA)->generateSecretKey();

        $this->actingAs($user)->post(route('fan.security.two-factor.confirm'), [
            'secret' => $secret, 'code' => (new Google2FA)->getCurrentOtp($secret),
        ]);

        $props = $this->get(route('fan.security'))->viewData('page')['props'];
        $this->assertCount(8, $props['flash']['two_factor_recovery_codes']);
        $this->assertSame(8, $props['security_settings']['recovery_codes_left']);
        $this->assertNull($this->get(route('fan.security'))->viewData('page')['props']['flash']['two_factor_recovery_codes']);
    }

    public function test_a_recovery_code_signs_in_once(): void
    {
        [$user, , $codes] = $this->withTwoFactor();
        [$other, , $theirs] = $this->withTwoFactor();

        $this->challenge($user, ['recovery_code' => $theirs[0]])->assertSessionHasErrors('recovery_code');
        $this->assertGuest();

        // As somebody types it from paper.
        $this->challenge($user, ['recovery_code' => ' '.strtoupper(str_replace('-', ' ', $codes[0]))])->assertSessionHasNoErrors();
        $this->assertAuthenticatedAs($user);
        $this->assertSame(1, LoginHistory::where('user_id', $user->id)->count());

        $this->challenge($user, ['recovery_code' => $codes[0]])->assertSessionHasErrors('recovery_code');
        $this->assertGuest();
        $this->challenge($user, ['recovery_code' => $codes[1]]);
        $this->assertAuthenticatedAs($user);
    }

    public function test_recovery_codes_share_the_attempt_limit(): void
    {
        [$user, $secret, $codes] = $this->withTwoFactor();

        for ($i = 0; $i < TwoFactorChallengeController::MAX_ATTEMPTS; $i++) {
            $this->challenge($user, ['recovery_code' => 'wrong-wrong']);
        }

        $this->challenge($user, ['recovery_code' => $codes[0]])->assertSessionHasErrors('code');
        $this->challenge($user, ['code' => (new Google2FA)->getCurrentOtp($secret)])->assertSessionHasErrors('code');
        $this->assertGuest();
    }

    public function test_an_empty_recovery_code_never_passes(): void
    {
        [$user] = $this->withTwoFactor();
        UserSecuritySetting::where('user_id', $user->id)->update(['two_factor_recovery_codes' => null]);

        foreach (['', '-', '   '] as $blank) {
            $this->challenge($user, ['recovery_code' => $blank])->assertSessionHasErrors();
            $this->assertGuest();
        }
    }

    public function test_new_codes_need_a_code_from_the_app(): void
    {
        [$user, $secret, $old] = $this->withTwoFactor();
        $this->actingAs($user);

        $this->post(route('fan.security.two-factor.recovery-codes'), ['code' => '000000'])
            ->assertSessionHasErrors('recovery_code')->assertSessionMissing('two_factor_recovery_codes');

        $new = $this->post(route('fan.security.two-factor.recovery-codes'), ['code' => (new Google2FA)->getCurrentOtp($secret)])
            ->assertSessionHasNoErrors()->getSession()->get('two_factor_recovery_codes');

        $this->challenge($user, ['recovery_code' => $old[0]]);
        $this->assertGuest();
        $this->challenge($user, ['recovery_code' => $new[0]]);
        $this->assertAuthenticatedAs($user);
    }

    public function test_codes_nobody_was_shown_do_not_count(): void
    {
        [$user] = $this->withTwoFactor();
        UserSecuritySetting::where('user_id', $user->id)
            ->update(['two_factor_recovery_codes' => Crypt::encryptString(json_encode([bin2hex(random_bytes(10))]))]);

        $props = $this->actingAs($user)->get(route('fan.security'))->viewData('page')['props'];
        $this->assertSame(0, $props['security_settings']['recovery_codes_left']);
    }

    public function test_each_role_lands_on_its_own_dashboard(): void
    {
        foreach ([
            'admin.dashboard' => ['is_admin' => true],
            'partner.dashboard' => ['is_partner' => true, 'partner_type' => 'travel_agent'],
            'institution.dashboard' => ['account_type' => 'institution'],
            'fan.dashboard' => [],
        ] as $route => $attributes) {
            [$user, $secret] = $this->withTwoFactor($attributes);

            $this->challenge($user, ['code' => (new Google2FA)->getCurrentOtp($secret)])
                ->assertRedirect(route($route));
        }
    }

    public function test_the_challenge_without_a_sign_in_goes_to_the_login_page(): void
    {
        $this->get(route('login.two-factor'))->assertRedirect(route('login'));
    }

    public function test_turning_it_off_needs_a_code(): void
    {
        [$user, $secret] = $this->withTwoFactor();
        $on = fn () => (bool) UserSecuritySetting::where('user_id', $user->id)->value('two_factor_enabled');
        $this->actingAs($user);

        foreach ([[], ['code' => ''], ['code' => '000000'], ['code' => 'wrong-wrong']] as $data) {
            $this->post(route('fan.security.two-factor'), $data)->assertSessionHasErrors('disable_code');
            $this->assertTrue($on());
        }

        $this->post(route('fan.security.two-factor'), ['code' => (new Google2FA)->getCurrentOtp($secret)])->assertSessionHasNoErrors();
        $this->assertFalse($on());
    }

    public function test_a_recovery_code_turns_it_off_when_the_phone_is_lost(): void
    {
        [$user, , $codes] = $this->withTwoFactor();

        $this->actingAs($user)->post(route('fan.security.two-factor'), ['code' => $codes[3]])->assertSessionHasNoErrors();

        $this->assertFalse((bool) UserSecuritySetting::where('user_id', $user->id)->value('two_factor_enabled'));
    }

    public function test_turning_it_off_shares_the_attempt_limit(): void
    {
        [$user, $secret] = $this->withTwoFactor();
        $this->actingAs($user);

        for ($i = 0; $i < TwoFactorChallengeController::MAX_ATTEMPTS; $i++) {
            $this->post(route('fan.security.two-factor'), ['code' => 'wrong-wrong']);
        }

        $this->post(route('fan.security.two-factor'), ['code' => (new Google2FA)->getCurrentOtp($secret)])->assertSessionHasErrors('disable_code');
        $this->assertTrue((bool) UserSecuritySetting::where('user_id', $user->id)->value('two_factor_enabled'));
    }

    public function test_setting_up_again_cannot_swap_the_authenticator(): void
    {
        [$user] = $this->withTwoFactor();
        $before = UserSecuritySetting::where('user_id', $user->id)->value('two_factor_secret');
        $new = (new Google2FA)->generateSecretKey();

        $this->actingAs($user)->post(route('fan.security.two-factor.confirm'), [
            'secret' => $new, 'code' => (new Google2FA)->getCurrentOtp($new),
        ])->assertSessionHasErrors('two_factor_code');

        $this->assertSame($before, UserSecuritySetting::where('user_id', $user->id)->value('two_factor_secret'));
    }
}
