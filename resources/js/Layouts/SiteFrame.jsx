import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { BadgeCheck, Clock3, Compass } from 'lucide-react';
import { InertiaRouter } from '@okjt/inertia';
import { SiteLayout, SiteProvider } from '@okjt/site';
import HeaderUserCluster from '@/Components/Common/HeaderUserCluster';
import PrivacyConsent from '@/Components/Common/PrivacyConsent';
import PublicMounts from '@/Components/Common/PublicMounts';
import { TournamentProvider, useTournament } from '@/Context/TournamentContext';
import { assetPath } from '@/lib/assets';
import { PLANNER_PATH, isPlainClick, isPlannerLink } from '@/lib/siteKit';
import { openTripPlanner } from '@/lib/tripPlanner';
import '../../css/tournament-switcher.css';
import '../../css/fan/dashboard-header-extras.css';
import '../../css/header.css';
import '../../css/site-kit.css';

/**
 * The frame of a public page on the OKJT site kit (@okjt/site): the kit's
 * header, footer and page data for search engines, with TFE's words, links
 * and colours (okjt.config.js, site-kit.css).
 *
 *   <SiteFrame title="For fans" description="…" closing={{ … }}> … </SiteFrame>
 *
 * `closing` is the kit's closing call to action; without it there is none. A
 * page drawn here is listed in lib/shellStyles SITE_KIT_PAGES (and
 * app.blade.php), so the landing template's styles stay off it.
 *
 * TFE's own, inside the kit's frame: the trip planner, the phone tab bar, the
 * install prompt, the cookie notice, Back, and a signed-in person's bell,
 * messages and account menu.
 */
const path = (name, params) => route(name, params, false);

const home = (user) => path(user?.is_admin ? 'admin.dashboard' : user?.is_partner ? 'partner.dashboard'
    : user?.account_type === 'institution' ? 'institution.dashboard' : 'fan.dashboard');

/** The kit's own menu button. Kit candidate: open the site menu from a tab bar. */
const menuButton = () => document.querySelector('.okjt-site-nav > div button[aria-expanded][aria-label$="menu"]');

/**
 * Back, and the signed-in cluster, in the kit's header. The kit has one place
 * for a project's own piece there (`themeToggle`) and draws it twice, once for
 * wide screens and once for phones, so only the one on screen fills itself.
 * Kit candidate: `site.headerStart` and `site.headerEnd`.
 */
function HeaderExtras() {
    const { user } = usePage().props.auth || {};
    const ref = useRef(null);
    const [shown, setShown] = useState(false);

    useEffect(() => {
        const check = () => setShown(ref.current?.parentElement.getClientRects().length > 0);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    const role = user?.is_admin ? 'admin' : user?.is_partner ? 'partner' : 'fan';

    return (
        <div ref={ref} className="tfe-header tfe-site-extras">
            {shown && <div id="tfe-header-back" className="tfe-header-back" />}
            {shown && user && (
                <div className="dashboard-header tfe-dv2-header__cluster" data-role={role}>
                    <div className="dashboard-header-actions">
                        <HeaderUserCluster user={user} role={role} />
                    </div>
                </div>
            )}
        </div>
    );
}

function useSite({ title, description, closing }) {
    const { auth } = usePage().props;
    const { tournament } = useTournament();
    const user = auth?.user;
    const journey = tournament?.short_name || tournament?.name || 'tournament';

    return useMemo(() => {
        const pages = [
            { to: path('about'), label: 'About' },
            { to: path('features'), label: 'Features' },
            { to: path('services'), label: 'Services' },
            { to: path('news'), label: 'News' },
            { to: path('learn.index'), label: 'Learn' },
            { to: path('community.tribes'), label: 'Tribes' },
            { to: path('partners.index'), label: 'Partners' },
            { to: path('contact'), label: 'Contact' },
        ];
        const logo = assetPath('/assets/img/logo/TFE-logo.png');

        return {
            brand: { name: 'The Football Experience', logo: { light: logo, dark: logo } },
            nav: pages,
            linkHover: 'dot',
            themeToggle: HeaderExtras,
            useAccount: () => ({ signedIn: Boolean(user) }),
            accountLinks: {
                signIn: { to: path('login'), label: 'Sign in' },
                signUp: { to: PLANNER_PATH, label: 'Plan my trip' },
                home: { to: home(user), label: 'Dashboard' },
            },
            // Photos are paths already; a place on the page is given its photo directly.
            usePhotos: () => ({ url: (src) => assetPath(src), alt: () => '' }),
            usePlaces: () => (place) => place,
            footer: {
                about: `Plan every fixture, stay, flight and ticket in one place, and go to the ${journey} with the fans who live for the game.`,
                columns: [
                    { title: 'Explore', links: pages.filter((p) => p.label !== 'Contact') },
                    { title: 'How it works', links: [
                        { to: path('walkthrough', 'fans'), label: 'For fans' },
                        { to: path('walkthrough', 'partners'), label: 'For partners' },
                        { to: path('walkthrough', 'schools'), label: 'For schools' },
                        { to: path('register'), label: 'Create account', signedIn: false },
                    ] },
                    { title: 'Contact', links: [
                        { to: path('contact'), label: 'Send a message' },
                        { to: 'mailto:info@wctfe.com', label: 'info@wctfe.com' },
                        { to: 'tel:+254799711789', label: '+254 799 711 789' },
                    ] },
                ],
                promises: [
                    { icon: Compass, text: 'A price before you need an account' },
                    { icon: BadgeCheck, text: 'Verified partners are marked' },
                    { icon: Clock3, text: 'Your place held for 48 hours' },
                ],
                cta: closing,
                watermark: 'tfe.',
                copyright: 'The Football Experience',
                madeBy: { label: 'Engineered by', name: 'OKJ Technologies', href: 'https://okjtech.co.ke', logo: '/assets/partner-logos/OKJTechLogo-White_Transparent.png' },
            },
            seo: {
                origin: window.location.origin,
                siteName: 'The Football Experience',
                locale: 'en_KE',
                defaultTitle: 'The Football Experience',
                defaultDescription: description,
                // Every page drawn here is public; anything unresolved would be marked noindex.
                resolve: () => ({ title: `${title} - The Football Experience`, description }),
            },
        };
    }, [user, journey, title, description, closing]);
}

/** The kit writes these into <head>; the next page is not theirs. */
function useCleanHead() {
    useEffect(() => () => {
        document.head.querySelectorAll('meta[name="robots"], meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]')
            .forEach((node) => node.remove());
    }, []);
}

function Frame({ title, description, closing, children }) {
    const site = useSite({ title, description, closing });
    useCleanHead();

    const onClickCapture = (e) => {
        const link = e.target.closest?.('a[href]');
        if (!link || !isPlainClick(e) || !isPlannerLink(link.href, window.location.origin)) return;
        e.preventDefault();
        if (menuButton()?.getAttribute('aria-expanded') === 'true') menuButton().click();
        // `venue` starts it on one stadium's matches.
        const venue = new URL(link.href).searchParams.get('venue');
        openTripPlanner(venue ? { venue } : {});
    };

    return (
        <SiteProvider site={site}>
            <div onClickCapture={onClickCapture}>
                <SiteLayout overlay cta={Boolean(closing)}>{children}</SiteLayout>
            </div>
            <PublicMounts onToggleMenu={() => menuButton()?.click()} />
            <PrivacyConsent />
        </SiteProvider>
    );
}

export default function SiteFrame(props) {
    return (
        <InertiaRouter>
            <TournamentProvider>
                <Frame {...props} />
            </TournamentProvider>
        </InertiaRouter>
    );
}
