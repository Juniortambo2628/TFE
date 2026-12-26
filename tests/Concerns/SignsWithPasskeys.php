<?php

namespace Tests\Concerns;

use App\Models\User;
use Illuminate\Support\Str;

/** A software authenticator: real keys and real signatures, no fixtures. */
trait SignsWithPasskeys
{
    protected static function b64u(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    /** @return array{key: \OpenSSLAsymmetricKey, id: string, handle: string} */
    protected function newAuthenticator(string $type = 'ec', int $idLength = 32): array
    {
        return [
            'key' => openssl_pkey_new($type === 'ec'
                ? ['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']
                : ['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]),
            'id' => self::b64u(random_bytes($idLength)),
            // 32 hex characters: what the old package gave out, and valid
            // base64url as it stands.
            'handle' => str_replace('-', '', (string) Str::uuid()),
        ];
    }

    protected function givePasskey(User $user, array $authenticator): void
    {
        $ec = openssl_pkey_get_details($authenticator['key'])['ec'];
        $pad = fn (string $part) => str_pad($part, 32, "\0", STR_PAD_LEFT);

        $user->passkeys()->create([
            'name' => 'Test key',
            'credential_id' => $authenticator['id'],
            'credential' => [
                'publicKeyCredentialId' => $authenticator['id'],
                'type' => 'public-key',
                'transports' => [],
                'attestationType' => 'none',
                'trustPath' => [],
                'aaguid' => '00000000-0000-0000-0000-000000000000',
                'credentialPublicKey' => self::b64u("\xa5\x01\x02\x03\x26\x20\x01\x21\x58\x20".$pad($ec['x'])."\x22\x58\x20".$pad($ec['y'])),
                'userHandle' => $authenticator['handle'],
                'counter' => 0,
            ],
        ]);
    }

    /** What the browser sends after the device signed $challenge. */
    protected function assertion(array $authenticator, string $challenge, array $with = []): array
    {
        $clientData = json_encode([
            'type' => 'webauthn.get',
            'challenge' => $challenge,
            'origin' => $with['origin'] ?? 'http://localhost',
            'crossOrigin' => false,
        ]);

        // Flags: present (1) and verified (4).
        $authData = hash('sha256', 'localhost', true).chr($with['flags'] ?? 0x05).pack('N', $with['counter'] ?? 1);
        openssl_sign($authData.hash('sha256', $clientData, true), $signature, $authenticator['key'], OPENSSL_ALGO_SHA256);

        return ['credential' => [
            'id' => $authenticator['id'],
            'rawId' => $authenticator['id'],
            'type' => 'public-key',
            'response' => [
                'authenticatorData' => self::b64u($authData),
                'clientDataJSON' => self::b64u($clientData),
                'signature' => self::b64u($signature),
                'userHandle' => $authenticator['handle'],
            ],
            'clientExtensionResults' => [],
        ]];
    }
}
