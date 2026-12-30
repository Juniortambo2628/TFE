<?php

use App\AdminTeam\AdminWorkspace;
use App\AdminTeam\Revision;

/*
| OKJT kit settings TFE overrides (docs/proposals/okjt-kit-migration.md,
| phase 0). Only top-level keys set here replace the kit's own
| (vendor/okjt/laravel-kit/config/okjt.php); everything else is the kit's.
*/

return [

    /*
    | The admins work together through the kit's team features: who is online,
    | roles, invitations and the version history (app/AdminTeam). They share
    | one workspace; `users.is_admin` says who they are.
    */
    'workspace' => [
        'model' => AdminWorkspace::class,
        'foreign_key' => 'workspace_id',
        'members_table' => 'workspace_members',
        'scope' => 'workspace',
        'header' => 'X-Workspace',
        'query' => 'workspace',
        'folder' => 'workspaces',
        'open_routes' => [],
    ],

    'collaboration' => [
        'online_seconds' => 60,
        'invite_days' => 7,
        'default_role' => 'editor',
        // The admin pages with a version history: keys as in lib/adminTeam.js.
        'badge_modules' => ['content', 'tournaments', 'news', 'announcements', 'ads', 'events', 'settings'],
        'visits_table' => 'module_visits',
        'token_name' => 'dashboard',
    ],

    'revisions' => [
        'model' => Revision::class,
        'coalesce_minutes' => 10,
        'keep_days' => 180,
    ],

    'security_headers' => [
        'enabled' => true,
        'headers' => [
            'X-Frame-Options' => 'SAMEORIGIN',
            'X-XSS-Protection' => '1; mode=block',
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Strict-Transport-Security' => 'max-age=31536000; includeSubDomains',
        ],
        'csp' => [
            'default-src' => ["'self'"],
            'script-src' => ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://fonts.googleapis.com'],
            'style-src' => ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            'font-src' => ["'self'", 'https://fonts.gstatic.com'],
            'img-src' => ["'self'", 'data:', 'https:', 'blob:'],
            'connect-src' => ["'self'", 'https:', 'wss:'],
        ],
        // TFE's own sources: the Figtree font comes from Bunny Fonts.
        // Clips: `blob:` is the preview of one being uploaded.
        'csp_extra' => [
            'media-src' => ["'self'", 'https:', 'blob:'],
            'style-src' => ['https://fonts.bunny.net'],
            'font-src' => ['https://fonts.bunny.net'],
        ],
        // Reported, not enforced, until browsers have shown what else the
        // pages load (maps, video embeds, payment pages).
        'csp_report_only' => true,
    ],

];
