<?php

$appUrl = (string) env('APP_URL', 'http://localhost');
$origins = array_filter(array_map('trim', explode(',', (string) env('WEBAUTHN_ORIGINS', ''))));

/*
 * Passkeys (laravel/passkeys). The routes are ours (routes/auth.php), so the
 * package's route settings are not used.
 */
return [
    // The domain a passkey belongs to. Changing it strands every passkey.
    'relying_party_id' => env('WEBAUTHN_ID') ?: parse_url($appUrl, PHP_URL_HOST),

    // Addresses a passkey may be used from (AppServiceProvider adds the
    // current one in development, where the port varies).
    'allowed_origins' => array_values(array_unique([$appUrl, ...$origins])),

    // Names an account to the device without saying whose it is.
    'user_handle_secret' => env('PASSKEYS_USER_HANDLE_SECRET', env('APP_KEY')),

    'timeout' => 60000,

    'guard' => 'web',
];
