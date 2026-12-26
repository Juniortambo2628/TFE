<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserSecuritySetting;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorService
{
    protected $google2fa;

    public function __construct(Google2FA $google2fa)
    {
        $this->google2fa = $google2fa;
    }

    /**
     * Generate a new secret key for the user.
     */
    public function generateSecretKey(): string
    {
        return $this->google2fa->generateSecretKey();
    }

    /**
     * Get the QR code SVG for the user.
     */
    public function getQrCodeSvg(string $company, string $holder, string $secret): string
    {
        $qrCodeUrl = $this->google2fa->getQRCodeUrl($company, $holder, $secret);

        $renderer = new ImageRenderer(
            new RendererStyle(200),
            new SvgImageBackEnd
        );

        $writer = new Writer($renderer);

        return $writer->writeString($qrCodeUrl);
    }

    /**
     * Verify the given OTP code against the secret.
     */
    public function verifyCode(string $secret, string $code): bool
    {
        return $this->google2fa->verifyKey($secret, $code);
    }

    /**
     * One-time codes for someone who has lost their phone: "k7mqx-2hvpd".
     * No 0/o or 1/i/l, because they are copied from paper.
     */
    public function generateRecoveryCodes(): array
    {
        $letters = 'abcdefghjkmnpqrstuvwxyz23456789';
        $part = fn () => implode('', array_map(
            fn () => $letters[random_int(0, strlen($letters) - 1)],
            range(1, 5),
        ));

        return Collection::times(8, fn () => $part().'-'.$part())->toArray();
    }

    /**
     * Enable 2FA for the user.
     *
     * @return string[] the recovery codes, to show once
     */
    public function enable(User $user, string $secret): array
    {
        $codes = $this->generateRecoveryCodes();

        UserSecuritySetting::updateOrCreate(
            ['user_id' => $user->id],
            [
                'two_factor_secret' => Crypt::encryptString($secret),
                'two_factor_recovery_codes' => Crypt::encryptString(json_encode($codes)),
                'two_factor_enabled' => true,
            ]
        );

        return $codes;
    }

    /**
     * Replace the recovery codes; the old ones stop working.
     *
     * @return string[] the new codes, to show once
     */
    public function replaceRecoveryCodes(User $user): array
    {
        $codes = $this->generateRecoveryCodes();

        UserSecuritySetting::where('user_id', $user->id)
            ->update(['two_factor_recovery_codes' => Crypt::encryptString(json_encode($codes))]);

        return $codes;
    }

    /** How many recovery codes are still unused. */
    public function recoveryCodesLeft(?UserSecuritySetting $settings): int
    {
        return count($this->recoveryCodes($settings));
    }

    /**
     * Accept a recovery code, once. Under a row lock, so that one code sent
     * twice at the same moment signs in once.
     */
    public function useRecoveryCode(User $user, string $code): bool
    {
        $plain = fn (string $value) => preg_replace('/[^a-z0-9]/', '', strtolower($value));

        return DB::transaction(function () use ($user, $code, $plain) {
            $settings = UserSecuritySetting::where('user_id', $user->id)->lockForUpdate()->first();
            $codes = $this->recoveryCodes($settings);

            foreach ($codes as $i => $stored) {
                if (hash_equals($plain($stored), $plain($code))) {
                    unset($codes[$i]);
                    $settings->update([
                        'two_factor_recovery_codes' => Crypt::encryptString(json_encode(array_values($codes))),
                    ]);

                    return true;
                }
            }

            return false;
        });
    }

    /** @return string[] */
    private function recoveryCodes(?UserSecuritySetting $settings): array
    {
        if (! $settings?->two_factor_recovery_codes) {
            return [];
        }

        // Codes made before Dec 2026 have no dash. Nobody was ever shown
        // them, so they do not count as codes the person has.
        return array_values(array_filter(
            json_decode(Crypt::decryptString($settings->two_factor_recovery_codes), true) ?: [],
            fn (string $code) => str_contains($code, '-'),
        ));
    }

    /**
     * Disable 2FA for the user.
     */
    public function disable(User $user)
    {
        UserSecuritySetting::where('user_id', $user->id)->update([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_enabled' => false,
        ]);
    }
}
