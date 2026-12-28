<?php

use App\Support\PublicImages;

/*
|--------------------------------------------------------------------------
| The public pages' wording
|--------------------------------------------------------------------------
|
| The copy and structure of the landing page (Pages/Home.jsx) and the three walkthrough
| pages (/for-fans, /for-partners, /for-schools — Pages/Walkthrough.jsx).
| Both are laid out as Mkreativity's landing pages, from the OKJT site kit's
| studio pieces (@okjt/site/studio); `pages` below is the wording of the rest
| of the public site.
|
| Every TEXT leaf here can be overridden from Admin -> Content -> Landing v2
| without a deploy: App\Support\LandingContent overlays SiteSetting rows
| keyed `landing_v2_{dot.path}` (e.g. `landing_v2_hero.title`). Structure is
| NOT overridable — ids, icons, partner types, links and image paths stay in
| this file (LandingContent::STRUCTURAL), so a CMS edit cannot break a page.
|
| Claims must be true of the platform today. Payment copy in particular does
| not promise M-Pesa or card: in-app payment depends on Paystack being
| configured (see docs/meetings/shots/README.md, B6).
|
| Image paths are root-relative (the Sprint 49 rule). Feature screenshots are
| produced from the seeded demo by scripts/landing-v2-screens.mjs.
*/

$screen = fn (string $name) => "/assets/img/landing-v2/{$name}.webp";

// Generated photography for the public pages (public/assets/img/public/).
// A placement only gets its photo once the file is committed, so a card or
// hero with no file yet keeps its current look rather than a broken image.
$photo = [PublicImages::class, 'photo'];

return [

    'hero' => [
        'eyebrow' => 'Football travel, planned in one place',
        // The host cities roll through after it: "Follow your team to Nairobi."
        'title' => 'Follow your team to',
        'tagline' => 'Matches, flights, stays and tickets for the tournaments you care about — priced in minutes, booked with verified partners, and shared with the fans going too.',
        'primary_cta' => 'Plan my trip',
        // {name} is the city on screen.
        'city_cta' => 'Trip to {name}',
    ],

    'about' => [
        'eyebrow' => 'About The Football Experience',
        'title' => 'Every part of a football trip, in one place.',
        'text' => 'TFE brings together the people who make a tournament trip happen — travel agents, hotels, airlines, ticketing and finance partners — so a fan can go from "I want to be there" to a booked trip without stitching it together alone.',
    ],

    // Who TFE is for. Each card leads to its walkthrough page.
    'audiences_heading' => ['eyebrow' => 'Who it is for', 'title' => 'Everyone on the trip.'],
    'audiences' => [
        [
            'id' => 'fans',
            'icon' => 'fas fa-person-running',
            'title' => 'For fans',
            'text' => 'Pick a match, get a price for the whole trip, and book it with a partner you can trust.',
            'link_label' => 'How it works for fans',
            'image' => $photo('hero-for-fans.webp', '/assets/img/backdrops/argentina-fans.jpg'),
            'who' => 'In the stands',
            'kinds' => ['Matches', 'Flights', 'Stays', 'Tickets', 'Tribes'],
        ],
        [
            'id' => 'partners',
            'icon' => 'fas fa-handshake',
            'title' => 'For partners',
            'text' => 'Publish trips, stays, seats and finance offers where travelling fans are already planning.',
            'link_label' => 'How it works for partners',
            'image' => $photo('hero-for-partners.webp', '/assets/img/backdrops/stadium-fans.jpg'),
            'who' => 'Behind every trip',
            'kinds' => ['Travel agents', 'Hotels', 'Airlines', 'Ticketing', 'Finance'],
        ],
        [
            'id' => 'schools',
            'icon' => 'fas fa-school',
            'title' => 'For schools & academies',
            'text' => 'Plan a group trip as an institution, declare the party once, and find programmes and learning resources.',
            'link_label' => 'How it works for schools',
            'image' => $photo('hero-for-schools.webp', '/assets/img/backdrops/field-top.jpg'),
            'who' => 'Travelling as a group',
            'kinds' => ['Schools', 'Universities', 'Academies', 'Community groups'],
        ],
    ],

    // Labels for the facts strip. The NUMBERS are counted from the database
    // on every request (HomeController::landingFacts) — never typed in here.
    // "singular|plural" — picked by the count, so one tournament does not
    // read "1 tournaments".
    'facts' => [
        'tournaments' => 'tournament open for planning|tournaments open for planning',
        'cities' => 'host city to travel to|host cities to travel to',
        'matches' => 'match to plan a trip around|matches to plan a trip around',
        'partners' => 'verified partner on the platform|verified partners on the platform',
    ],

    // The big question cards. The FAQ below adds the ones they do not cover.
    'questions' => [
        'eyebrow' => 'Before you start',
        'lead' => 'The questions fans ask before a tournament, answered before you sign up.',
        'cards' => [
            ['title' => 'Do I need an account?', 'accent' => 'Not to see a price.', 'tag' => 'Planning', 'image' => $photo('card-about-estimate.webp'), 'note' => 'Pick matches and price the whole trip without signing in. Your estimate comes with you if you decide to save or book it.'],
            ['title' => 'Who can I trust?', 'accent' => 'Look for the verified mark.', 'tag' => 'Partners', 'image' => $photo('card-about-verified.webp'), 'note' => 'Each partner has its own page on TFE, and the ones TFE has verified are marked wherever you meet them.'],
            ['title' => 'Can I spread the cost?', 'accent' => 'Ask a finance partner.', 'tag' => 'Paying', 'image' => $photo('card-about-savings.webp'), 'note' => 'Request financing for a trip you have saved. The finance partner decides, and you follow it on your Financing page.'],
            ['title' => 'Can our school go?', 'accent' => 'As one group.', 'tag' => 'Schools', 'image' => $photo('card-contact-school.webp'), 'note' => 'Register as an institution and declare the party once: how many adults, how many under-18s. TFE holds no pupil details.'],
        ],
    ],

    // A fan's trip, start to finish: the cards that slide past.
    'journey' => [
        'eyebrow' => 'From start to finish',
        'title' => 'How a trip comes together.',
        'steps' => [
            ['title' => 'Pick your matches', 'when' => 'No account needed', 'image' => $photo('card-contact-pricing.webp'), 'text' => 'Choose the fixtures you want to see, or just how many — no account needed.'],
            ['title' => 'Get a price for the whole trip', 'when' => 'No account needed', 'image' => $photo('card-feature-currencies.webp'), 'text' => 'Flights, stay, tickets and the rest, estimated together in your own currency.'],
            ['title' => 'Book with a verified partner', 'when' => 'When you are ready', 'image' => $photo('card-services-partners.webp'), 'text' => 'Pick a partner package at its published price, or save your plan for partners to quote on.'],
            ['title' => 'Pay, or spread the cost', 'when' => 'When you book', 'image' => $photo('card-feature-mpesa.webp'), 'text' => 'Pay online where your partner offers it, or ask a finance partner to help you get there.'],
            ['title' => 'Travel with your tribe', 'when' => 'Before, during and after', 'image' => $photo('card-feature-tribes.webp'), 'text' => 'Find the fans going too, before, during and after the tournament.'],
        ],
    ],

    // "Inside TFE" — the feature explorer. Each area shows what the fan will
    // actually see: a desktop and a phone screenshot from the seeded demo.
    'explorer' => [
        'eyebrow' => 'Inside TFE',
        'title' => 'Everything a trip needs',
        // The giant line behind the home page's turning cards.
        'line' => 'Your matches · your seats · your stay · your tribe ·',
        'text' => 'Pick an area to see the screen that does it, on a laptop and on a phone.',
        'areas' => [
            [
                'id' => 'plan',
                'icon' => 'fas fa-calculator',
                'label' => 'Plan & budget',
                'summary' => 'A trip estimate in three steps, then a full budget you can save and come back to.',
                'points' => [
                    'Matches, flights, stay, tickets and extras in one total',
                    'Seven currencies, including KES, NGN, ZAR and XOF',
                    'Save several plans and compare them',
                ],
                'cta_label' => 'Plan my trip',
                'action' => 'planner',
                'desktop' => $screen('plan-desktop'),
                'phone' => $screen('plan-phone'),
            ],
            [
                'id' => 'book',
                'icon' => 'fas fa-suitcase-rolling',
                'label' => 'Book a trip',
                'summary' => 'Fixed-price packages from verified partners, bookable in a few taps.',
                'points' => [
                    'Every package shows who runs it and what it includes',
                    'Your place is held for 48 hours while you pay',
                    'Track every step of the trip after you book',
                ],
                'cta_label' => 'See who runs trips',
                'action' => 'link:/partners',
                'desktop' => $screen('book-desktop'),
                'phone' => $screen('book-phone'),
            ],
            [
                'id' => 'tickets',
                'icon' => 'fas fa-ticket',
                'label' => 'Tickets & seats',
                'summary' => 'Match tickets by seating tier, chosen on a 3D map of the stadium.',
                'points' => [
                    'Four seating tiers per match, each with its own price',
                    'See where you will sit before you pay',
                    'Availability shown only where real seats are on sale',
                ],
                'cta_label' => 'Browse matches',
                'action' => 'planner',
                'desktop' => $screen('tickets-desktop'),
                'phone' => $screen('tickets-phone'),
            ],
            [
                'id' => 'finance',
                'icon' => 'fas fa-coins',
                'label' => 'Financing',
                'summary' => 'Ask a finance partner to help you pay for a saved trip, and follow the decision.',
                'points' => [
                    'Request financing against a trip you have planned',
                    'The decision comes from the finance partner, not TFE',
                    'Updates arrive in your notifications',
                ],
                'cta_label' => 'Plan a trip to finance',
                'action' => 'planner',
                'desktop' => $screen('finance-desktop'),
                'phone' => $screen('finance-phone'),
            ],
            [
                'id' => 'community',
                'icon' => 'fas fa-users', // fa-people-group is FA 6.1; the bundle is 6.0.0
                'label' => 'Tribes & community',
                'summary' => 'Fan communities for each tournament: open ones anyone can read, private ones you ask to join.',
                'points' => [
                    'Join tribes of fans travelling to the same matches',
                    'Discussions, posts and meetups',
                    'Public tribes are readable without an account',
                ],
                'cta_label' => 'Browse tribes',
                'action' => 'link:/tribes',
                'desktop' => $screen('community-desktop'),
                'phone' => $screen('community-phone'),
            ],
        ],
    ],

    'trips' => [
        'eyebrow' => 'Book in a few taps',
        'title' => 'Trips you can book now',
        'text' => 'Fixed-price packages from verified partners. Pick one, sign in, and pay — no quote to wait for.',
    ],

    // Partner categories. Grouped from the platform's partner types until the
    // team settles the final list (plan item A6). Each type links to the
    // directory filtered to it.
    'partners' => [
        'eyebrow' => 'Partners',
        'title' => 'The people behind every trip',
        'text' => 'Every partner has its own page on TFE, with the trips, stays and offers it publishes. Verified partners are marked.',
        'cta_label' => 'Become a partner',
        'directory_label' => 'See every partner',
        'categories' => [
            ['id' => 'travel', 'image' => $photo('card-partners-travel.webp'), 'icon' => 'fas fa-plane-departure', 'label' => 'Travel & stays', 'text' => 'Travel agents, hotels and airlines that package the trip itself.', 'types' => ['travel_agent', 'hotel_provider', 'airline']],
            ['id' => 'money', 'image' => $photo('card-partners-money.webp'), 'icon' => 'fas fa-building-columns', 'label' => 'Money', 'text' => 'Banks and finance partners that help fans pay for the journey.', 'types' => ['finance_partner']],
            ['id' => 'tickets', 'image' => $photo('card-partners-tickets.webp'), 'icon' => 'fas fa-ticket', 'label' => 'Tickets & events', 'text' => 'Ticket sellers and organisers of the events around the matches.', 'types' => ['ticketing_partner', 'event_organiser']],
            ['id' => 'football', 'image' => $photo('card-partners-football.webp'), 'icon' => 'fas fa-futbol', 'label' => 'Football', 'text' => 'Clubs, federations, sponsors and the schools programmes growing the next generation.', 'types' => ['club', 'federation', 'sponsor', 'school_community']],
        ],
    ],

    'faq' => [
        'eyebrow' => 'Questions',
        'title' => 'Before you start',
        'home_title' => 'And a few more',
        // `in_cards`: already answered by the home page's question cards, so
        // its list leaves it out. The Contact page shows them all.
        'items' => [
            ['in_cards' => true, 'q' => 'Do I need an account to plan a trip?', 'a' => 'No. You can pick matches and get a price for the whole trip without signing in. You only create an account when you want to save the plan or book it, and your estimate comes with you.'],
            ['q' => 'How do I pay?', 'a' => 'Where online payment is switched on for your booking, you pay securely through Paystack, by card or M-Pesa. Otherwise your travel partner arranges payment with you directly. Either way your place is held for 48 hours while you pay.'],
            ['in_cards' => true, 'q' => 'Can I spread the cost?', 'a' => 'You can ask a finance partner to help pay for a trip you have saved. The finance partner makes the decision and you follow it on your Financing page.'],
            ['in_cards' => true, 'q' => 'Who are the partners?', 'a' => 'Travel agents, hotels, airlines, ticketing and finance partners, clubs and schools programmes. Each has its own page on TFE, and the ones TFE has verified are marked.'],
            ['q' => 'Does it work on my phone?', 'a' => 'Yes. TFE works in any modern browser, on a phone as well as a laptop. There is nothing to install.'],
            ['q' => 'How do partners join?', 'a' => 'Get in touch through the Contact page. Once your partner account is set up, you can publish listings straight away and they appear on your own page.'],
            ['in_cards' => true, 'q' => 'Can a school book a group trip?', 'a' => 'Yes. Schools, academies and community groups register as an institution, plan the trip like any fan, and declare the travelling party once — how many adults and how many under-18s. TFE holds no pupil details.'],
        ],
    ],

    'community' => [
        'eyebrow' => 'Live from the community',
        'title' => 'What fans are saying',
        'text' => 'Public posts from fans planning the trip, and the tribes they travel with.',
        'cta_label' => 'Browse tribes',
    ],

    'closing' => [
        'eyebrow' => 'Three steps to a price',
        'title' => 'Be there',
        'accent' => 'when it starts.',
        'text' => 'Get a price for the whole trip in three steps. No account needed until you are ready to book.',
        'primary' => 'Plan my trip',
        'secondary' => 'Browse trips',
    ],

    /*
    |----------------------------------------------------------------------
    | Walkthrough pages — one per audience
    |----------------------------------------------------------------------
    | A step-by-step page that shows how each audience uses TFE before they
    | sign up (Najenga's Journey shape). `cta.action` is what the final button
    | does: planner | link:{path} | route:{name}.
    */
    'walkthroughs' => [

        'fans' => [
            'title' => 'For fans',
            'eyebrow' => 'For fans',
            'headline' => 'Your tournament trip,',
            'accent' => 'step by step.',
            'tagline' => 'How a fan goes from picking a match to walking into the stadium — and what TFE does at each step.',
            'background' => $photo('hero-for-fans.webp', '/assets/img/backdrops/argentina-fans.jpg'),
            // The numbers on the hero. Facts about the platform: keep them true.
            'glance' => [
                ['value' => '3', 'label' => 'steps to a price, no account'],
                ['value' => '7', 'label' => 'currencies to see it in'],
                ['value' => '48h', 'label' => 'to pay once your place is held'],
            ],
            'questions' => [
                'eyebrow' => 'Your side of the trip',
                'lead' => 'What you want to know before you travel, and where TFE answers it.',
                'cards' => [
                    ['title' => 'What will it cost?', 'accent' => 'Priced before you sign up.', 'tag' => 'Budget', 'image' => $photo('card-feature-currencies.webp'), 'note' => 'Flights, stay, tickets and extras in one estimate, in any of seven currencies.'],
                    ['title' => 'Where will I sit?', 'accent' => 'Pick it on the map.', 'tag' => 'Seats', 'image' => $photo('card-feature-seatmap.webp'), 'note' => 'A 3D map of the stadium shows each tier and its price. Availability shows only where real seats are on sale.'],
                    ['title' => 'How do I pay?', 'accent' => 'Card or M-Pesa.', 'tag' => 'Payment', 'image' => $photo('card-feature-mpesa.webp'), 'note' => 'Where online payment is switched on for your booking. Otherwise your travel partner arranges it with you, and your place is held for 48 hours.'],
                    ['title' => 'Who else is going?', 'accent' => 'Find your tribe.', 'tag' => 'Community', 'image' => $photo('card-feature-tribes.webp'), 'note' => 'Join fans travelling to the same matches. Some tribes are open to anyone, some ask you to request a place.'],
                ],
            ],
            // The steps slide past, then the screens that do them turn in front of `line`.
            'steps' => ['eyebrow' => 'From start to finish', 'title' => 'From match to stadium.'],
            'screens' => ['eyebrow' => 'The screens that do it', 'line' => 'Your matches · your seats · your stay · your tribe ·'],
            'chapters' => [
                ['title' => 'Pick your matches', 'when' => 'No account needed', 'text' => 'Start from a match, a stadium or just a number of games. The planner works without an account.', 'points' => ['Filter by team, venue or stage', 'Plan from any stadium on the home page'], 'photo' => $photo('card-contact-pricing.webp'), 'image' => $screen('planner-desktop'), 'phone' => $screen('planner-phone')],
                ['title' => 'Get a price for the whole trip', 'when' => 'No account needed', 'text' => 'Tell us where you are travelling from, how many of you are going and for how long. You get one estimate for flights, stay, tickets and extras, in your own currency.', 'points' => ['Seven currencies', 'See what each part costs'], 'photo' => $photo('card-about-estimate.webp'), 'image' => $screen('plan-desktop'), 'phone' => null],
                ['title' => 'Book with a partner', 'when' => 'Once you have picked a trip', 'text' => 'Pick a verified partner\'s package at its published price, or save your plan so partners can quote on it.', 'points' => ['Who runs each trip is always shown', 'Your place is held for 48 hours while you pay'], 'photo' => $photo('card-contact-partner.webp'), 'image' => $screen('book-desktop'), 'phone' => $screen('book-phone')],
                ['title' => 'Choose your seats', 'when' => 'When tickets are on sale', 'text' => 'Match tickets are sold by seating tier, and the 3D stadium map shows where each tier is.', 'points' => ['Four tiers per match', 'Real availability only'], 'photo' => $photo('card-partners-tickets.webp'), 'image' => $screen('tickets-desktop'), 'phone' => $screen('tickets-phone')],
                ['title' => 'Pay, or spread the cost', 'when' => 'When you book', 'text' => 'Pay online where your partner offers it, or ask a finance partner to help with a trip you have saved.', 'points' => ['Financing decisions come from the finance partner', 'Every update lands in your notifications'], 'photo' => $photo('card-partners-money.webp'), 'image' => $screen('finance-desktop'), 'phone' => $screen('finance-phone')],
                ['title' => 'Travel with your tribe', 'when' => 'Before and during the trip', 'text' => 'Join the fans going to the same matches, share plans and meet up on the day.', 'points' => ['Open and private tribes', 'Posts, replies and events'], 'photo' => $photo('card-services-fans.webp'), 'image' => $screen('community-desktop'), 'phone' => $screen('community-phone')],
            ],
            'cta' => ['title' => 'Ready to plan yours?', 'text' => 'Three steps to a price for the whole trip. No account needed yet.', 'label' => 'Plan my trip', 'action' => 'planner', 'secondary' => 'See the whole platform'],
        ],

        'partners' => [
            'title' => 'For partners',
            'eyebrow' => 'For partners',
            'headline' => 'Reach fans',
            'accent' => 'while they are planning.',
            'tagline' => 'How travel agents, hotels, airlines, ticketing and finance partners work on TFE — from publishing an offer to measuring what it brings in.',
            'background' => $photo('hero-for-partners.webp', '/assets/img/backdrops/stadium-fans.jpg'),
            // The numbers on the hero. Facts about the platform: keep them true.
            'glance' => [
                ['value' => '1', 'label' => 'page of your own, in your colours'],
                ['value' => '7', 'label' => 'currencies fans can plan in'],
                ['value' => '48h', 'label' => 'for a fan to pay for a held place'],
            ],
            'questions' => [
                'eyebrow' => 'Your side of the trip',
                'lead' => 'What partners ask before they join, and how TFE handles it.',
                'cards' => [
                    ['title' => 'Do I wait for approval?', 'accent' => 'Not to publish.', 'tag' => 'Publishing', 'image' => $photo('card-services-partners.webp'), 'note' => 'Once your account is set up, a trip, offer or event is live as soon as you save it. Hide it, or show it again, whenever you like.'],
                    ['title' => 'Who sees my requests?', 'accent' => 'You, not your competitors.', 'tag' => 'Requests', 'image' => $photo('card-contact-partner.webp'), 'note' => 'When a fan builds a trip around one of your listings, the brief lands in your queue. No other partner can open it.'],
                    ['title' => 'How do fans know it is us?', 'accent' => 'You have your own page.', 'tag' => 'Your page', 'image' => $photo('card-about-verified.webp'), 'note' => 'Your logo, your colours and everything you offer, at a link you can share. Partners TFE has checked carry the verified mark.'],
                    ['title' => 'What does it bring in?', 'accent' => 'You see the numbers.', 'tag' => 'Results', 'image' => $photo('card-partners-money.webp'), 'note' => 'Your dashboard counts the requests you receive through TFE, the ones you approve and the revenue they bring in.'],
                ],
            ],
            // The steps slide past, then the screens that do them turn in front of `line`.
            'steps' => ['eyebrow' => 'From start to finish', 'title' => 'From first offer to results.'],
            'screens' => ['eyebrow' => 'The screens that do it', 'line' => 'Your page · your offers · your requests · your numbers ·'],
            'chapters' => [
                ['title' => 'Your own page on TFE', 'when' => 'When you join', 'text' => 'Every partner gets a branded page with its story, its colours and everything it offers. Verified partners are marked across the platform.', 'points' => ['Your logo, accent colour and hero image', 'A link fans can share'], 'photo' => $photo('card-partners-travel.webp'), 'image' => $screen('partner-hub-desktop'), 'phone' => null],
                ['title' => 'Publish what you sell', 'when' => 'Whenever you have an offer', 'text' => 'Packages, tours, offers, events and programmes go live as soon as you save them, and you can hide or show each one at any time.', 'points' => ['Trip details only where they apply', 'Published under your name'], 'photo' => $photo('card-partners-tickets.webp'), 'image' => $screen('partner-listings-desktop'), 'phone' => null],
                ['title' => 'Answer fans who picked you', 'when' => 'When a fan picks you', 'text' => 'When a fan builds a trip around one of your listings, their brief lands in your queue. You quote, and they are notified.', 'points' => ['Only briefs for your own listings', 'School groups arrive with their party declared'], 'photo' => $photo('card-feature-alerts.webp'), 'image' => $screen('partner-requests-desktop'), 'phone' => null],
                ['title' => 'See what it brings in', 'when' => 'Any time', 'text' => 'Your dashboard counts the requests you receive through TFE, the ones you approve, and the revenue they bring in.', 'points' => ['Figures for your own listings only'], 'photo' => $photo('card-feature-currencies.webp'), 'image' => $screen('partner-dashboard-desktop'), 'phone' => null],
            ],
            'cta' => ['title' => 'Bring your offer to travelling fans', 'text' => 'Tell us who you are and what you offer, and we will set up your partner account.', 'label' => 'Become a partner', 'action' => 'route:contact', 'secondary' => 'See the whole platform'],
        ],

        'schools' => [
            'title' => 'For schools & academies',
            'eyebrow' => 'For schools & academies',
            'headline' => 'Group trips and programmes,',
            'accent' => 'run by the institution.',
            'tagline' => 'How a school, academy or community group plans a tournament trip on TFE — and where to find programmes and learning resources.',
            'background' => $photo('hero-for-schools.webp', '/assets/img/backdrops/field-top.jpg'),
            // The numbers on the hero. Facts about the platform: keep them true.
            'glance' => [
                ['value' => '3', 'label' => 'steps to open the account'],
                ['value' => '1', 'label' => 'official signs for the school'],
                ['value' => '0', 'label' => 'pupil details kept by TFE'],
            ],
            'questions' => [
                'eyebrow' => 'Your side of the trip',
                'lead' => 'What a school asks before it takes a group, and where the answer sits.',
                'cards' => [
                    ['title' => 'Who is responsible?', 'accent' => 'The school stays in charge.', 'tag' => 'Safeguarding', 'image' => $photo('card-about-schools.webp'), 'note' => 'Consent, supervision and safeguarding stay with the school, as on any trip. A named official declares the group for it.'],
                    ['title' => 'What does TFE keep?', 'accent' => 'Numbers, never names.', 'tag' => 'Privacy', 'image' => $photo('card-contact-school.webp'), 'note' => 'How many adults, how many under-18s and the youngest age. No pupil names and no birthdays.'],
                    ['title' => 'Will partners know?', 'accent' => 'It is on every request.', 'tag' => 'Partners', 'image' => $photo('card-services-schools.webp'), 'note' => 'Once you declare the party, partners see that minors are travelling before they quote.'],
                    ['title' => 'What else is there?', 'accent' => 'Programmes and guides.', 'tag' => 'All year', 'image' => $photo('card-partners-football.webp'), 'note' => 'Leagues, festivals and coaching programmes from schools partners, and a Learning Hub that is free to read.'],
                ],
            ],
            // The steps slide past, then the screens that do them turn in front of `line`.
            'steps' => ['eyebrow' => 'From start to finish', 'title' => 'From sign-up to the season.'],
            'screens' => ['eyebrow' => 'The screens that do it', 'line' => 'One account · one plan · one party · one official ·'],
            'chapters' => [
                ['title' => 'Register as an institution', 'when' => 'Before you start', 'text' => 'The account belongs to the school, not to one teacher, and a named official acts for it.', 'points' => ['Schools, universities, academies, clubs and community groups', 'Reviewed before it is verified'], 'photo' => $photo('card-feature-passkeys.webp'), 'image' => $screen('register-institution-desktop'), 'phone' => null],
                ['title' => 'Plan the trip', 'when' => 'When you know the dates', 'text' => 'Use the same planner and budget tools as any fan, for the whole party.', 'points' => ['One estimate for the group', 'Save it and share it with partners'], 'photo' => $photo('card-contact-pricing.webp'), 'image' => $screen('plan-desktop'), 'phone' => null],
                ['title' => 'Declare the party once', 'when' => 'Before partners quote', 'text' => 'Say how many adults and how many under-18s are travelling, and who signs for the school. Partners see that minors are travelling; TFE holds no pupil details.', 'points' => ['The school runs consent and safeguarding', 'Partners are told minors are travelling'], 'photo' => $photo('card-about-savings.webp'), 'image' => $screen('school-dashboard-desktop'), 'phone' => null],
                ['title' => 'Programmes and learning', 'when' => 'All year', 'text' => 'Find leagues, festivals and coaching programmes from schools partners, and open guides for coaches, parents and players in the Learning Hub.', 'points' => ['The Learning Hub is free to read', 'Programmes show dates, place and price'], 'photo' => $photo('hero-learn.webp'), 'image' => $screen('learn-desktop'), 'phone' => null],
            ],
            'cta' => ['title' => 'Register your school or academy', 'text' => 'Three short steps, and a named official to act for the institution.', 'label' => 'Create an institution account', 'action' => 'route:register.institution', 'secondary' => 'See the whole platform'],
        ],
    ],
    /*
    | The other public pages (/about, /partners, …). Same
    | rules as above: wording here, wiring (icons, actions, ids) ignored by
    | the CMS. `{name}` in a hub or tournament line is that page's name.
    */
    'pages' => [
        'about' => [
            'sections' => [
                ['id' => 'what', 'label' => 'What TFE is'],
                ['id' => 'principles', 'label' => 'How we work'],
                ['id' => 'behind', 'label' => 'Who is behind it'],
            ],
            'principles' => [
                'eyebrow' => 'How we work',
                'title' => 'Four things we hold to',
                'text' => 'They decide what we build, and what we leave to the people better placed to do it.',
                'items' => [
                    ['icon' => 'fas fa-calculator', 'title' => 'An estimate before an account', 'image' => $photo('card-about-estimate.webp'), 'text' => 'Anyone can price a trip in three steps. We only ask you to sign in when you want to save or book it.'],
                    ['icon' => 'fas fa-circle-check', 'title' => 'Partners we have checked', 'image' => $photo('card-about-verified.webp'), 'text' => 'Trips, flights, tickets and financing come from partners on TFE. A verified badge means we have checked who they are.'],
                    ['icon' => 'fas fa-building-columns', 'title' => 'Your savings stay with your bank', 'image' => $photo('card-about-savings.webp'), 'text' => 'Saving and financing run through bank and finance partners. TFE never holds, receives or moves your savings.'],
                    ['icon' => 'fas fa-school', 'title' => 'Schools stay in charge of their pupils', 'image' => $photo('card-about-schools.webp'), 'text' => 'A school declares its own group through a named official. It runs consent and supervision; TFE holds no pupil data.'],
                ],
            ],
            'behind' => [
                'eyebrow' => 'Who is behind it',
                'title' => 'Built by OKJ Technologies with Terik Tours',
                'text' => 'A technology team and a travel company, building the trip we wanted to take ourselves: one plan, one price and the people who make it happen, all in one place.',
            ],
            'closing' => ['title' => 'See what your trip would cost', 'text' => 'Three steps, no account.', 'primary' => 'Plan my trip', 'secondary' => 'How it works'],
        ],
        'features' => [
            'sections' => [
                ['id' => 'inside', 'label' => 'The main screens'],
                ['id' => 'more', 'label' => 'Also built in'],
            ],
            'more' => [
                'eyebrow' => 'Also built in',
                'title' => 'The smaller things that add up',
                'text' => 'Some depend on a partner switching them on, and we say where they do.',
                'items' => [
                    ['icon' => 'fas fa-coins', 'title' => 'Seven currencies', 'image' => $photo('card-feature-currencies.webp'), 'text' => 'Plan in US dollars, euros, pounds, shillings, rand, naira or CFA francs. A saved plan keeps the currency you chose.'],
                    ['icon' => 'fas fa-cube', 'title' => '3D seat map', 'image' => $photo('card-feature-seatmap.webp'), 'text' => 'See each ground tier by tier, and how full it is where tickets are on sale through TFE.'],
                    ['icon' => 'fas fa-mobile-screen-button', 'title' => 'M-Pesa', 'image' => $photo('card-feature-mpesa.webp'), 'text' => 'Pay a booking from your phone, where in-app payment is switched on.'],
                    ['icon' => 'fas fa-comment-sms', 'title' => 'Text alerts', 'image' => $photo('card-feature-alerts.webp'), 'text' => 'Quotes, payments and holds about to expire, by SMS or WhatsApp. Only if you ask, and one reply stops them.'],
                    ['icon' => 'fas fa-fingerprint', 'title' => 'Passkeys', 'image' => $photo('card-feature-passkeys.webp'), 'text' => 'Sign in with your fingerprint or face instead of a password, and add two-step sign-in.'],
                    ['icon' => 'fas fa-users', 'title' => 'Tribes', 'image' => $photo('card-feature-tribes.webp'), 'text' => 'Supporter groups for each tournament, public, by request or by invitation.'],
                ],
            ],
            'closing' => ['title' => 'Try it with your own trip', 'text' => 'Pick a match and see the price, before you sign up.', 'primary' => 'Plan my trip', 'secondary' => 'See the services'],
        ],
        'services' => [
            'sections' => [
                ['id' => 'for-fans', 'label' => 'For fans'],
                ['id' => 'for-partners', 'label' => 'For partners'],
                ['id' => 'for-schools', 'label' => 'For schools'],
                ['id' => 'partners', 'label' => 'Partner types'],
            ],
            'groups' => [
                [
                    'id' => 'for-fans',
                    'image' => $photo('card-services-fans.webp'),
                    'eyebrow' => 'For fans',
                    'title' => 'Everything between you and the stadium',
                    'text' => 'One plan from the match you pick to the trip home.',
                    'items' => ['A trip estimate in three steps, no account needed', 'Packages from verified partners, with the price up front', 'Match tickets by tier, through ticketing partners', 'Financing requests to a finance partner, or saving with your bank', 'Your whole trip, and what happens next, on one booking page'],
                    'link_label' => 'How it works for fans',
                    'action' => 'link:/for-fans',
                ],
                [
                    'id' => 'for-partners',
                    'image' => $photo('card-services-partners.webp'),
                    'eyebrow' => 'For partners',
                    'title' => 'A shop window and a request queue',
                    'text' => 'Travel agents, airlines, hotels, ticketing and finance partners, clubs and sponsors.',
                    'items' => ['A branded hub page fans can find in the directory', 'Listings that go live the moment you save them', 'Trip requests from fans who picked your listing', 'Your own numbers: requests, sales and revenue'],
                    'link_label' => 'How it works for partners',
                    'action' => 'link:/for-partners',
                ],
                [
                    'id' => 'for-schools',
                    'image' => $photo('card-services-schools.webp'),
                    'eyebrow' => 'For schools and academies',
                    'title' => 'Group trips, declared once',
                    'text' => 'An institution account, with a named official who acts for it.',
                    'items' => ['Plan group trips on the same tools fans use', 'Declare the travelling party: adults, under-18s, youngest age', 'Partners see that minors travel on every request', 'Free coaching and safeguarding guides in the Learning Hub'],
                    'link_label' => 'How it works for schools',
                    'action' => 'link:/for-schools',
                ],
            ],
            'closing' => ['title' => 'Start with an estimate', 'text' => 'It takes three steps, and you can save it later.', 'primary' => 'Plan my trip', 'secondary' => 'Contact us'],
        ],
        'news' => [
            'intro' => 'Headlines from around football, from public news sources. Each one opens on the publisher\'s site.',
            'empty' => 'The news feed is not switched on yet.',
            'closing' => ['title' => 'Going to the tournament?', 'text' => 'Price your trip before the crowds do.', 'primary' => 'Plan my trip', 'secondary' => 'Our partners'],
        ],
        'contact' => [
            'sections' => [
                ['id' => 'message', 'label' => 'Send a message'],
                ['id' => 'routes', 'label' => 'Quicker routes'],
                ['id' => 'faq', 'label' => 'Questions'],
            ],
            'form' => [
                'eyebrow' => 'Send a message',
                'title' => 'Tell us what you need',
                'text' => 'Messages reach the TFE team. We reply by email.',
                'subjects' => ['Planning a trip', 'Becoming a partner', 'A school or group trip', 'My booking', 'Something else'],
                'submit' => 'Send message',
            ],
            'routes' => [
                'eyebrow' => 'Quicker routes',
                'title' => 'You may not need to wait for us',
                'items' => [
                    ['icon' => 'fas fa-plane', 'title' => 'Pricing a trip', 'image' => $photo('card-contact-pricing.webp'), 'text' => 'The planner gives you an estimate straight away.', 'label' => 'Plan my trip', 'action' => 'planner'],
                    ['icon' => 'fas fa-handshake', 'title' => 'Finding a partner', 'image' => $photo('card-contact-partner.webp'), 'text' => 'Every partner on TFE, by type and tournament.', 'label' => 'Browse partners', 'action' => 'link:/partners'],
                    ['icon' => 'fas fa-school', 'title' => 'A school trip', 'image' => $photo('card-contact-school.webp'), 'text' => 'Register your institution in three steps.', 'label' => 'Register a school', 'action' => 'route:register.institution'],
                ],
            ],
            'closing' => ['title' => 'Ready when you are', 'text' => 'Price a trip now, and talk to us about the rest.', 'primary' => 'Plan my trip', 'secondary' => 'Back to the top'],
        ],
        'partners' => [
            'eyebrow' => 'Partners',
            'title' => 'Every partner behind your trip',
            'tagline' => 'Travel agents, airlines, hotels, ticketing and finance partners, clubs and schools programmes: the organisations whose offers you book on TFE.',
            'search' => 'Search partners by name, service or place',
            'type_label' => 'Type',
            'tournament_label' => 'Tournament',
            'all' => 'All',
            'count' => 'partner|partners',
            'empty_title' => 'No partners match those filters',
            'empty_text' => 'Try another type, or clear the tournament.',
            'clear' => 'Clear filters',
            'closing' => ['title' => 'Want your business here?', 'text' => 'Publish your packages, flights, tickets or programmes to fans planning their trip.', 'primary' => 'Become a partner', 'secondary' => 'How it works for partners'],
        ],
        'hub' => [
            'sections' => [
                ['id' => 'about', 'label' => 'About'],
                ['id' => 'support', 'label' => 'What they do'],
                ['id' => 'steps', 'label' => 'How it works'],
                ['id' => 'tickets', 'label' => 'Tickets'],
                ['id' => 'listings', 'label' => 'On offer'],
            ],
            'verified' => 'Verified partner',
            'contact' => 'Contact',
            'website' => 'Website',
            'offer_title' => 'What they offer',
            'support_eyebrow' => 'What they do',
            'support_title' => 'How {name} supports your trip',
            'steps_eyebrow' => 'How it works',
            'steps_title' => 'From first look to the day itself',
            'tickets_eyebrow' => 'Tickets',
            'tickets_title' => 'On-sale fixtures',
            'listings_eyebrow' => 'On offer',
            'listings_title' => 'Available from {name}',
            'listings_empty' => 'Nothing published yet. Check back soon.',
            'closing' => ['title' => 'Plan a trip around what {name} offers', 'text' => 'Get an estimate first, then book the package that fits.', 'primary' => 'Plan my trip', 'secondary' => 'All partners'],
        ],
        'tournament' => [
            'sections' => [
                ['id' => 'glance', 'label' => 'At a glance'],
                ['id' => 'highlights', 'label' => 'Highlights'],
                ['id' => 'offers', 'label' => 'Plan your trip'],
                ['id' => 'teams', 'label' => 'Teams'],
            ],
            'glance_eyebrow' => 'At a glance',
            'offers_eyebrow' => 'Plan your trip',
            'offers_title' => 'Trips to {name}',
            'offers_text' => 'Packages from verified partners. Open one to see what it includes.',
            'teams_eyebrow' => 'Teams',
            'closing' => ['title' => 'Going to {name}?', 'text' => 'See what your trip would cost, in three steps.', 'primary' => 'Plan my trip', 'secondary' => 'Our partners'],
            'closing_past' => ['title' => 'The next tournament is already in motion', 'text' => 'Lock in your plans early.', 'primary' => 'Plan the next one', 'secondary' => 'Our partners'],
        ],
        'listing' => [
            'sections' => [
                ['id' => 'details', 'label' => 'Details'],
                ['id' => 'how', 'label' => 'How booking works'],
                ['id' => 'more', 'label' => 'More like this'],
            ],
            'how' => [
                'eyebrow' => 'How booking works',
                'title' => 'Three steps from here',
                'steps' => [
                    ['title' => 'Book now', 'text' => 'Choose this listing. Your place is held for 48 hours.'],
                    ['title' => 'Sign in or sign up', 'text' => 'One account for your plan, your booking and your messages.'],
                    ['title' => 'Pay', 'text' => 'Pay in the app where that is switched on, or through the partner\'s own checkout.'],
                ],
            ],
            'more_eyebrow' => 'More like this',
            'closing' => ['title' => 'Not sure yet?', 'text' => 'Price the whole trip first: flights, stay and tickets together.', 'primary' => 'Plan my trip', 'secondary' => 'All partners'],
        ],
        'learn' => [
            'closing' => ['title' => 'Running a programme?', 'text' => 'Schools and academies publish leagues, courses and guides on TFE.', 'primary' => 'Register a school', 'secondary' => 'How it works for schools'],
        ],
        'tribes' => [
            'closing' => ['title' => 'Travel with your people', 'text' => 'Join a tribe for your tournament, or start one.', 'primary' => 'Join TFE', 'secondary' => 'Plan my trip'],
        ],
    ],
];
