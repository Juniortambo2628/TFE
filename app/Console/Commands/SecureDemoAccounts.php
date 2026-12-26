<?php

namespace App\Console\Commands;

use App\Models\User;
use Database\Seeders\DemoCredentials;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Moves seeded accounts off the documented default password (Dec 2026).
 *
 * Seeders create an account once and never touch it again, so an account
 * seeded before DEMO_ACCOUNT_PASSWORD was set keeps `password` for good.
 * Only accounts still on that default are changed; one whose password a
 * person has set is left alone.
 *
 * `--check` changes nothing: the deploy runs it first and stops when no
 * password is configured.
 */
class SecureDemoAccounts extends Command
{
    protected $signature = 'tfe:secure-demo-accounts {--check : Only check that a password is configured}';

    protected $description = 'Give seeded accounts still on the default password the configured one';

    public function handle(): int
    {
        if (DemoCredentials::isDefault()) {
            $this->error('DEMO_ACCOUNT_PASSWORD is not set (or is the documented default). Set it in .env and deploy again.');

            return self::FAILURE;
        }

        if ($this->option('check')) {
            return self::SUCCESS;
        }

        $changed = 0;
        foreach (User::whereIn('email', DemoCredentials::EMAILS)->get() as $user) {
            if (Hash::check(DemoCredentials::DEFAULT, (string) $user->password)) {
                $user->forceFill([
                    'password' => Hash::make(DemoCredentials::password()),
                    // Ends "remember me" sign-ins made with the old one.
                    'remember_token' => Str::random(60),
                ])->save();
                $changed++;
            }
        }

        $this->info("{$changed} seeded account(s) moved off the default password.");

        return self::SUCCESS;
    }
}
