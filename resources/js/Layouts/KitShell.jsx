import React, { useEffect, useMemo } from 'react';
import { router, usePage } from '@inertiajs/react';
import { InertiaRouter } from '@okjt/inertia';
import { DashboardProvider, DashboardShell } from '@okjt/dashboard';
import { Toaster } from '@/Components/ui/sonner';
import Footer from '@/Components/Footer';
import HeaderBack from '@/Components/Common/HeaderBack';
import HeaderUserCluster from '@/Components/Common/HeaderUserCluster';
import PageTransition from '@/Components/Common/PageTransition';
import PanelActivity from '@/Components/Common/DashboardV2/PanelActivity';
import PageToolbar from '@/Components/Common/DashboardV2/PageToolbar';
import { ActiveNavProvider, ToolbarProvider, useActiveNav } from './DashboardV2';
import { activeMenuItem, dashboardTabs } from '@/lib/dashboardTabs';
import { sectionCounts } from '@/lib/activityCounts';
import { assetPath } from '@/lib/assets';
import '../../css/fan/_shared.css';
import '../../css/fan/dashboard.css';
import '../../css/fan/fan-dashboard-cards.css';
import '../../css/fan/fan-dashboard-header.css';
import '../../css/fan/dashboard-header-extras.css';
import '../../css/fan/dashboard-hero.css';
import '../../css/dashboard-v2.css';
import '../../css/header.css';
import '../../css/kit-shell.css';

/**
 * A TFE role's dashboard in the OKJT kit's shell (kit migration phase 4,
 * docs/proposals/okjt-kit-migration.md): the kit's sidebar, header and phone
 * tab bar around TFE's own pages. One role at a time; institution first.
 *
 * What stays TFE's for now, and why:
 *  - The page content. It sits in `.tfe-dv2` (KitPage), so the pages look as
 *    they did, and moves to the kit's page pieces (AdminPageHero,
 *    AdminSummaryCards, Modal) page by page.
 *  - The page toolbar (PageToolbar): DashboardHero portals a page's actions
 *    into it. It goes when the pages move to AdminPageLayout.
 *  - The skeleton between pages (PageTransition): the kit's pageSkeleton
 *    covers lazy routes; an Inertia visit is a wait it cannot see.
 *  - The bell, envelope and account menu (HeaderUserCluster), and Back.
 *  - The footer, last on every dashboard page.
 *
 * The frame itself is laid out as Najenga's (Dec 2026): the same sidebar that
 * folds to icons, page-title row, one card that fits the screen, and floating
 * toolbar, in TFE's colours. A page gets the inside of it from
 * Components/Common/DashboardPage.
 *
 * Off for now: who's online, Share and Version history (they need the kit's
 * collaboration API on TFE's server; docs/proposals/okjt-kit-migration.md §8)
 * and the tour.
 */

/** The names the kit asks for itself, as Font Awesome (one icon set). */
const NAMED = {
    search: 'fa-magnifying-glass',
    'panel-expand': 'fa-angles-left',
    'panel-collapse': 'fa-angles-right',
    close: 'fa-xmark',
    'chevron-up': 'fa-chevron-up',
    'hide-toolbar': 'fa-chevron-down',
    filters: 'fa-sliders',
    more: 'fa-ellipsis',
    bookmark: 'fa-bookmark',
    'trend-up': 'fa-arrow-trend-up',
    'trend-down': 'fa-arrow-trend-down',
    'trend-flat': 'fa-minus',
    crumb: 'fa-chevron-right',
    'arrow-up': 'fa-arrow-up',
};

/** 'fas fa-users', a bare 'fa-users', or one of the kit's own names. */
function iconFor(name) {
    const icon = NAMED[name] ?? name;
    if (/^fa[srb]? fa-/.test(icon)) return faIcon(icon);
    return icon.startsWith('fa-') ? faIcon(`fas ${icon}`) : null;
}

/** A Font Awesome class as the component the kit's sidebar expects. */
const FA_ICONS = new Map();
function faIcon(className) {
    // One component per class, so a re-render never swaps the icon's type.
    if (FA_ICONS.has(className)) return FA_ICONS.get(className);
    function FaIcon({ className: extra = '' }) {
        return <i className={`${className} tfe-kit-fa ${extra}`} aria-hidden="true" />;
    }
    FaIcon.displayName = `FaIcon(${className})`;
    FA_ICONS.set(className, FaIcon);
    return FaIcon;
}

/** The phone menu button's icon, white on the dark header. */
function MenuIcon() {
    return <i className="fas fa-bars tfe-kit-fa text-xl text-white/80" aria-hidden="true" />;
}

/** The part of the menu an item is in: { heading, items }. */
function menuGroup(menu, item) {
    let group = { heading: null, items: [] };
    for (const entry of menu) {
        if (entry.heading) {
            if (group.items.includes(item)) break;
            group = { heading: entry.heading, items: [] };
        } else group.items.push(entry);
    }
    return group;
}

/**
 * The side panel of a page that has no filters or sections of its own: the
 * other pages of its menu group (where the menu has groups), then the next step and the latest activity.
 * Desktop only; a phone has the tab bar and the bell for these.
 */
function useDefaultPanel() {
    const { item } = useActiveNav();
    const group = item?.group;
    return {
        id: 'tfe-page',
        title: group?.heading || 'What’s new',
        icon: group?.heading ? item?.icon : 'fa-bell',
        desktopOnly: true,
        items: (group?.heading ? group.items : []).map((it) => ({ id: it.route, label: it.label, icon: it.icon })),
        activeId: item?.route,
        onChange: (name) => router.visit(route(name)),
        content: <PanelActivity />,
    };
}

/** A route name as the path the kit matches against (no host). */
function pathFor(name) {
    try {
        return new URL(route(name), window.location.origin).pathname;
    } catch {
        return null;
    }
}

/**
 * TFE's menu constants ({ label, icon, route } and `{ heading }` markers) as
 * the kit's `shell.nav` groups. One source: the same constant the old
 * sidebar reads, so the two cannot drift while both exist.
 */
export function navFromMenu(menu) {
    const groups = [{ title: undefined, items: [] }];
    for (const item of menu) {
        if (item.heading) {
            groups.push({ title: item.heading, items: [] });
            continue;
        }
        const path = pathFor(item.route);
        if (!path) continue;
        groups[groups.length - 1].items.push({
            path,
            label: item.label,
            icon: faIcon(item.icon),
            id: `sidebar-item-${item.label.toLowerCase().replace(/\s+/g, '-')}`,
        });
    }
    return groups.filter((g) => g.items.length > 0);
}

/** TFE's tab picks (route names) as the kit's `shell.tabBar.tabs` (paths). */
export function tabsFromMenu(menu, tabs) {
    return dashboardTabs(menu, tabs, '').map((t) => ({
        path: pathFor(t.route),
        label: t.label,
        primary: !!t.primary,
    })).filter((t) => t.path);
}

/**
 * The sidebar item for this page, for DashboardHero's icon and breadcrumb
 * and for Back (the old sidebar published it; the kit's does not).
 */
function ActiveNavSync({ menu }) {
    const { url } = usePage();
    const { setItem } = useActiveNav();
    const active = useMemo(() => {
        const found = activeMenuItem(menu, url);
        return found && { ...found, group: menuGroup(menu, found) };
    }, [menu, url]);
    useEffect(() => { setItem(active || null); }, [active, setItem]);
    return null;
}

function RoleBadge({ icon, label }) {
    return (
        <span className="tfe-dv2-header__badge tfe-kit-badge">
            <i className={icon} aria-hidden="true" />
            {label}
        </span>
    );
}

/**
 * Pages built on the kit's own page parts (AdminPageLayout). They do not
 * get TFE's floating PageToolbar: their actions are in the kit's hero. The
 * other pages in the shell still portal their hero actions into it.
 */
const KIT_PAGE_PREFIXES = ['Institution/', 'Admin/', 'Partner/', 'Fan/Security'];

/** The page under the kit's frame, with TFE's page styles around it. */
function KitPage({ role, children }) {
    const { component } = usePage();
    const onKitPage = KIT_PAGE_PREFIXES.some((p) => component.startsWith(p));
    return (
        <div className={`tfe-dv2 tfe-kit-page${onKitPage ? ' tfe-kit-page--kit' : ''}`} data-dashboard="v2" data-role={role}>
            <div className="tfe-dv2__page">
                <PageTransition role={role}>{children}</PageTransition>
            </div>
            <Footer />
            {!onKitPage && <PageToolbar />}
        </div>
    );
}

/**
 * @param {object} props
 * @param {string} props.role        TFE role ('institution', …): data-role, page styles
 * @param {Array}  props.menu        the role's menu constant (INSTITUTION_MENU, …)
 * @param {Array}  props.tabs        the role's tab picks (INSTITUTION_TABS, …)
 * @param {string} props.homeRoute   the role's dashboard route
 * @param {{icon: string, label: string}} [props.badge]  the header's role badge
 * @param {Function} [props.headerTools]  a component before the bell (the fan's tournament)
 * @param {object} [props.search]    the header search's own records ({ find, placeholder }; see the
 *                                   kit's DashboardSearch). Without it: this role's pages.
 */
export default function KitShell({ role, menu, tabs, homeRoute, badge, headerTools: HeaderTools, search, children }) {
    const { auth } = usePage().props;
    const user = auth?.user;
    const homePath = pathFor(homeRoute) || '/';

    const frame = useMemo(() => {
        function HeaderStart() {
            return <KitHeaderStart homeRoute={homeRoute} badge={badge} />;
        }
        function Notifications() {
            return <KitHeaderCluster role={role} Tools={HeaderTools} />;
        }
        return {
            home: { label: 'Dashboard', path: homePath },
            iconFor,
            useDefaultPanel,
            // The kit's look for dark dashboards (Najenga's): pages that use
            // AdminPageLayout / AdminPageHero / AdminSummaryCards get it.
            componentDefaults: {
                PageLayout: { variant: 'bold', compact: true },
                PageHero: { variant: 'bold' },
                SummaryCards: { variant: 'stats' },
                SidePanel: { variant: 'bold' },
                FloatingToolbar: { variant: 'bold', mainLabel: true },
                EmptyState: { variant: 'card' },
            },
            shell: {
                logo: { src: assetPath('/assets/img/logo/TFE-logo.png'), alt: 'The Football Experience', to: homePath },
                nav: navFromMenu(menu),
                tabBar: tabs?.length ? { tabs: tabsFromMenu(menu, tabs), label: `${badge?.label || 'Dashboard'} tabs` } : false,
                pageSkeleton: true,
                // Najenga's frame, in TFE's near-black.
                collapsible: true,
                sidebarWidth: 256,
                railWidth: 80,
                background: 'linear-gradient(180deg, rgb(8 8 10 / 0.72), rgb(8 8 10 / 0.9)), url(/assets/img/dashboard-backdrop.webp) center / cover no-repeat fixed, #08080a',
                sidebarBackground: 'linear-gradient(to bottom, #16161a, #0b0b0d)',
                sidebarScrollbar: 'rgba(255, 255, 255, 0.12) transparent',
                sidebarClass: 'border-r border-white/[0.07]',
                logoBoxClass: 'px-6 pb-4 pt-6 transition hover:bg-white/[0.04]',
                logoClass: 'h-20 w-full max-w-[9.5rem] object-contain',
                railLogoClass: 'h-9 w-12 object-contain',
                navClass: 'py-2 px-2',
                navTitleClass: 'mb-1 px-3 text-xs font-semibold text-white/55',
                navItemClass: 'tfe-kit-nav px-3 py-2 !gap-2.5',
                navActiveClass: 'is-current bg-white/[0.08] text-white font-semibold',
                navIdleClass: 'text-white/65 hover:bg-white/[0.06] hover:text-white',
                navLabelClass: 'truncate',
                badgeClass: 'bg-[#e31b23] text-white',
                headerBackground: 'rgb(8 8 10 / 0.72)',
                headerBorder: 'none',
                headerClass: 'px-4 !gap-0',
                headerStartClass: 'gap-1.5 sm:gap-4 min-w-0',
                headerEndClass: 'gap-1.5 sm:gap-4 min-w-0',
                headerButtonClass: 'text-white/70 hover:bg-white/10 hover:text-white',
                menuButtonClass: 'text-white/70 hover:bg-white/10 hover:text-white transition',
                MenuIcon,
                menuNewsDot: false, // the tab bar's Menu and the header's own counts say it
                mainClass: 'min-w-0 overflow-x-clip',
                search: search || true,
                headerActions: [],
                HeaderStart,
                Notifications,
                // No collaboration API: never render the kit's own panels.
                ShareModal: () => null,
                HistoryDrawer: () => null,
            },
        };
    }, [role, menu, tabs, homeRoute, homePath, badge, HeaderTools, search]);

    // The sidebar's "new" counts (lib/activityCounts), in the shape of the
    // kit's heartbeat: it asks its `api` on every page change. No request is
    // made, and nobody else is reported online. Kept apart from the frame, or
    // a new count would remount the header's menus.
    const counts = JSON.stringify(sectionCounts(auth?.activityBadges || {}, auth?.unreadMessagesCount || 0));
    const dashboard = useMemo(() => {
        const badges = JSON.parse(counts);
        return {
            ...frame,
            modules: menu.filter((m) => m.route).map((m) => ({ key: m.route, path: pathFor(m.route), label: m.label })),
            api: { post: async () => ({ data: { presence: [], badges } }) },
        };
    }, [frame, menu, counts]);

    return (
        <InertiaRouter>
            <ActiveNavProvider>
                <ToolbarProvider>
                    <ActiveNavSync menu={menu} />
                    <DashboardProvider dashboard={dashboard}>
                        <div className="tfe-kit-shell" data-role={role}>
                            <DashboardShell>
                                <KitPage role={role}>{children}</KitPage>
                            </DashboardShell>
                        </div>
                    </DashboardProvider>
                    <Toaster />
                </ToolbarProvider>
            </ActiveNavProvider>
        </InertiaRouter>
    );
}

/** Back (on every page but home) and the role badge, after the menu button. */
function KitHeaderStart({ homeRoute, badge }) {
    const { item } = useActiveNav();
    const onHome = route().current(homeRoute);
    let back = null;
    if (!onHome) {
        const inSection = item?.route && !route().current(item.route) && item.route !== homeRoute;
        back = inSection
            ? <HeaderBack parentHref={route(item.route)} parentLabel={item.label} />
            : <HeaderBack parentHref={route(homeRoute)} parentLabel="Dashboard" />;
    }
    return (
        <div className="tfe-header tfe-kit-header-start">
            <div id="tfe-header-back" className="tfe-header-back">{back}</div>
            {badge && <RoleBadge {...badge} />}
        </div>
    );
}

/** The bell, envelope and account menu, styled as in TFE's own header. */
function KitHeaderCluster({ role, Tools }) {
    const { auth } = usePage().props;
    return (
        <div className="tfe-header tfe-header--dashboard tfe-kit-cluster">
            <div className="dashboard-header tfe-dv2-header__cluster" data-role={role}>
                <div className="dashboard-header-actions">
                    {Tools && <Tools variant="dashboard" />}
                    <HeaderUserCluster user={auth?.user} role={role} />
                </div>
            </div>
        </div>
    );
}
