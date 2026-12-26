<?php

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Passkeys move from laragear/webauthn (abandoned) to laravel/passkeys.
 *
 * The passkeys people already have are carried over, so nobody registers
 * again. The old table is left as it is: the previous release still works if
 * this one has to be rolled back.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('passkeys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            // The package's own migration says 191 here. A credential id is
            // chosen by the device and can be longer (see the 2026_09_28
            // migration); 510 fits MySQL's index limit.
            $table->string('credential_id', 510)->unique();
            $table->json('credential');
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();
        });

        if (Schema::hasTable('webauthn_credentials')) {
            $this->carryOver();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('passkeys');
    }

    private function carryOver(): void
    {
        $rows = DB::table('webauthn_credentials')
            ->join('users', 'users.id', '=', 'webauthn_credentials.authenticatable_id')
            ->where('authenticatable_type', 'App\\Models\\User')
            ->whereNull('disabled_at')
            ->orderBy('webauthn_credentials.created_at')
            ->select('webauthn_credentials.*')
            ->get();

        foreach ($rows as $row) {
            try {
                $key = $this->coseKey(Crypt::decryptString($row->public_key));
            } catch (DecryptException) {
                $key = null; // Stored under another APP_KEY: it could not sign in before either.
            }

            if ($key === null) {
                Log::warning('Passkey not carried over: its key could not be read.', ['user_id' => $row->authenticatable_id]);

                continue;
            }

            DB::table('passkeys')->insert([
                'user_id' => $row->authenticatable_id,
                'name' => $row->alias ?: 'Passkey',
                'credential_id' => $row->id,
                'credential' => json_encode([
                    'publicKeyCredentialId' => $row->id,
                    'type' => 'public-key',
                    'transports' => json_decode($row->transports ?? '[]', true) ?: [],
                    'attestationType' => 'none',
                    'trustPath' => [],
                    'aaguid' => $row->aaguid ?: '00000000-0000-0000-0000-000000000000',
                    'credentialPublicKey' => $this->base64Url($key),
                    // The device was given the 32 hex characters as if they
                    // were base64url, and hands the same characters back.
                    'userHandle' => str_replace('-', '', $row->user_id),
                    'counter' => (int) $row->counter,
                ]),
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }
    }

    /** A PEM public key in the form passkeys use (COSE, RFC 9053), or null. */
    private function coseKey(string $pem): ?string
    {
        $key = openssl_pkey_get_public($pem);
        $details = $key ? openssl_pkey_get_details($key) : false;

        // ES256: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
        if ($details && ($details['ec']['curve_name'] ?? null) === 'prime256v1') {
            $point = fn (string $part) => "\x58\x20".str_pad($details['ec'][$part], 32, "\0", STR_PAD_LEFT);

            return "\xa5\x01\x02\x03\x26\x20\x01\x21".$point('x')."\x22".$point('y');
        }

        // RS256: {1: 3, 3: -257, -1: n, -2: e}
        if ($details && isset($details['rsa'])) {
            ['n' => $n, 'e' => $e] = $details['rsa'];

            return "\xa4\x01\x03\x03\x39\x01\x00\x20\x59".pack('n', strlen($n)).$n."\x21".chr(0x40 + strlen($e)).$e;
        }

        return null;
    }

    private function base64Url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
};
