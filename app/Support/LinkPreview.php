<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * What a shared link shows in WhatsApp, Facebook or a search result: the
 * title, description and picture in the page's <head>, written by the server
 * because those readers never run the page's JavaScript.
 *
 * It reads only the props the page already sends a signed-out visitor, so a
 * preview cannot say more than the page does (an invite-only tribe or an
 * unpublished listing is a 404 before it gets here). A page not listed in
 * `words()` - a dashboard, sign-in, a password reset - gets the site's general
 * words and no address of its own.
 *
 * In the browser the site kit then keeps the same tags up to date
 * (Layouts/SiteFrame.jsx): keep the titles here the same as the pages' own.
 */
class LinkPreview
{
    public const SITE = 'The Football Experience';

    /** 1200 x 630, a JPEG under 300 KB: some apps skip a larger picture or another format. */
    public const IMAGE = '/assets/img/share/tfe.jpg';

    /** component => title, for the pages whose words are their hero's. */
    private const SECTIONS = [
        'Sections/About' => 'About',
        'Sections/Features' => 'Features',
        'Sections/Services' => 'Services',
        'Sections/News' => 'News',
        'Sections/Contact' => 'Contact',
        'Community/Tribes' => 'Tribes',
        'Learn/Index' => 'Learning Hub',
    ];

    /**
     * @param  array{component: string, props: array<string, mixed>}  $page  the Inertia page
     * @return array{public: bool, title: string, description: string, image: string, url: ?string, own_image: bool}
     */
    public static function for(array $page, Request $request): array
    {
        $words = self::words($page['component'], $page['props'] ?? []);
        $image = self::picture($words['image'] ?? null);

        return [
            'public' => $words !== null,
            'title' => $words ? $words['title'].' - '.self::SITE : self::SITE,
            'description' => self::plain($words['description'] ?? null) ?: self::plain(config('landing_v2.hero.tagline')),
            'image' => $image ?? url(self::IMAGE),
            'own_image' => $image !== null,
            'url' => $words ? $request->url() : null,
        ];
    }

    /** @return array{title: string, description: ?string, image?: ?string}|null null: not a page to preview */
    private static function words(string $component, array $props): ?array
    {
        $get = fn (string $key) => data_get($props, $key);

        if (isset(self::SECTIONS[$component])) {
            return ['title' => self::SECTIONS[$component], 'description' => $get('hero.tagline')];
        }

        $words = match ($component) {
            'Home' => ['title' => 'Plan your football trip', 'description' => $get('content.hero.tagline')],
            'Walkthrough' => ['title' => $get('page.title'), 'description' => $get('page.tagline')],
            'PartnersIndex' => ['title' => 'Partners', 'description' => LandingContent::all()['pages']['partners']['tagline'] ?? null],
            'Tournaments/Show' => [
                'title' => $get('tournament.name'),
                'description' => $get('tournament.tagline') ?: $get('tournament.wikipedia_extract'),
            ],
            'Community/TribeShow' => ['title' => $get('tribe.name'), 'description' => $get('tribe.description'), 'image' => $get('tribe.banner')],
            'PartnerHub' => [
                'title' => $get('profile.display_name'),
                'description' => $get('profile.tagline') ?: $get('profile.about'),
                'image' => $get('profile.hero_image'),
            ],
            'Learn/Show' => ['title' => $get('resource.title'), 'description' => $get('resource.summary'), 'image' => $get('resource.hero_image')],
            'Listings/Show' => [
                'title' => $get('listing.name'),
                'description' => $get('listing.description')
                    ?: 'Published by '.($get('listing.publisher.display_name') ?: self::SITE),
                'image' => $get('listing.hero_image'),
            ],
            default => null,
        };

        return $words && filled($words['title']) ? $words : null;
    }

    private static function plain(?string $text): string
    {
        return Str::limit(Str::squish(html_entity_decode(strip_tags((string) $text), ENT_QUOTES | ENT_HTML5)), 200, '…');
    }

    /** A picture's full address: a web address, or a path on this site. Anything else, and drawings, are left out. */
    private static function picture(?string $path): ?string
    {
        $path = trim((string) $path);
        if (! preg_match('#^(https?://|/(?!/))#i', $path) || preg_match('/\.svg(\?|$)/i', $path)) {
            return null;
        }

        return str_starts_with($path, '/') ? url($path) : $path;
    }
}
