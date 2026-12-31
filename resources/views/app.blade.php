<!DOCTYPE html>
<html class="dark" lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        {{-- viewport-fit=cover lets the installed app (and Safari) draw
             under the notch and home bar; the tab bar and dialogs already
             pad for them with env(safe-area-inset-*). --}}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        {{-- What a shared link shows (App\Support\LinkPreview). In the browser
             the site kit keeps these same tags up to date. --}}
        @php($preview = \App\Support\LinkPreview::for($page, request()))
        <title data-inertia>{{ $preview['public'] ? $preview['title'] : config('app.name', 'The Football Experience') }}</title>
        <meta name="description" content="{{ $preview['description'] }}">
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ \App\Support\LinkPreview::SITE }}">
        <meta property="og:locale" content="en_KE">
        <meta property="og:title" content="{{ $preview['title'] }}">
        <meta property="og:description" content="{{ $preview['description'] }}">
        <meta property="og:image" content="{{ $preview['image'] }}">
        @unless ($preview['own_image'])
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
        @endunless
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $preview['title'] }}">
        <meta name="twitter:description" content="{{ $preview['description'] }}">
        <meta name="twitter:image" content="{{ $preview['image'] }}">
        @if ($preview['url'])
            <meta property="og:url" content="{{ $preview['url'] }}">
            <link rel="canonical" href="{{ $preview['url'] }}">
        @endif
        <link rel="icon" type="image/png" href="{{ asset('assets/img/logo/TFE-logo.png') }}">

        {{-- Installable website (docs/proposals/mobile-app.md, phase 0):
             the manifest, the home-screen icons and the app's own bar
             colour. The service worker is registered from app.jsx. --}}
        <link rel="manifest" href="/manifest.webmanifest">
        <meta name="theme-color" content="#0a0a0c">
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
        <meta name="apple-mobile-web-app-title" content="TFE">

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=figtree:400,500,600&display=swap" rel="stylesheet" />

        {{-- Font Awesome is self-hosted (see public/assets/libs +
             public/assets/webfonts). Serving it from our own origin removes
             a render-blocking third-party request to cdnjs — which is
             especially slow/unreliable on the networks our fans use — and
             keeps icons working even if a CDN is blocked. The solid weight
             (used the most) is preloaded so icons don't flash in. --}}
        <link rel="preload" href="{{ asset('assets/webfonts/fa-solid-900.woff2') }}" as="font" type="font/woff2" crossorigin>
        <link rel="stylesheet" href="{{ asset('assets/libs/font-awesome.min.css') }}">

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.jsx', "resources/js/Pages/{$page['component']}.jsx"])
        @inertiaHead
        
        {{-- Iconify defines the <iconify-icon> web component (Header,
             Footer, landing cards, TournamentSwitcher). Deferred so it
             doesn't block the parser in <head>; the custom element upgrades
             its instances as soon as the script finishes, so icons still
             appear without a render-blocking request. --}}
        <script defer src="{{ asset('assets/libs/iconify-icon.min.js') }}"></script>
    </head>
    <body class="font-sans antialiased">
        @inertia
        
        <!-- Google Translate Widget Container (Moved to Header) -->
        <!-- <div id="google_translate_element"></div> -->
        
        <script type="text/javascript">
            function googleTranslateElementInit() {
                window.googleTranslateLoaded = true;
                window.dispatchEvent(new Event('google-translate-loaded'));
            }
        </script>
        {{-- Deferred: the Google Translate widget is not needed for first
             paint. Loading it defer (and letting the callback fire after
             parse) keeps it off the critical path so pages become
             interactive sooner. --}}
        <script defer type="text/javascript" src="//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"></script>
    </body>
</html>
