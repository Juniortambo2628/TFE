<?php

namespace App\Providers;

use App\AdminTeam\Comment;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Laravel\Passkeys\Passkeys;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Passkeys use our own routes (routes/auth.php): the package's would
        // skip two-factor and the login history, and one shares a route name.
        Passkeys::ignoreRoutes();

        if ($this->app->environment('production')) {
            $this->app->bind('path.public', function () {
                return base_path('../public_html');
            });
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        // `artisan serve` runs on a port APP_URL doesn't mention.
        if ($this->app->environment('local', 'testing')) {
            Passkeys::allowedOriginsUsing(fn () => [
                ...config('passkeys.allowed_origins'),
                request()->getSchemeAndHttpHost(),
            ]);
        }

        Schema::defaultStringLength(191);

        Comment::followRecords();

        // NOTE: Vite::prefetch() (blanket asset prefetch) is deliberately
        // NOT enabled. It injects a script that eagerly downloads EVERY
        // chunk in the manifest (~100 files / multiple MB) on every page
        // load — even the login page pulled the whole app, which read as
        // "the site is extremely slow" on slower connections. With it off,
        // each page loads only its own chunk and subsequent SPA navigations
        // fetch page chunks on demand (small, fast). If instant navigation
        // is wanted later, prefer Inertia's per-link prefetch
        // (<Link prefetch="hover">) over prefetching the entire manifest.
    }
}
