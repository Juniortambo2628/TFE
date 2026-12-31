import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signIn } from './helpers';

// Every page a person can open, for every role, scanned by axe (Dec 2026; it
// covered fourteen pages before). Serious and critical WCAG 2 A/AA findings
// fail the run, and so does a page without exactly one main heading.
//
// Every dashboard page also has to keep the kit's layout: a side panel beside
// one card that fits the window, where only the card scrolls. On a phone the
// page flows, but never sideways.
//
// An entry is a path, or [list page, part of a link's address] for a page
// that needs an id: the first such link on the list page is opened, or, where
// the list is a table, its first row is picked and opened from the toolbar.
const PAGES = {
    public: [null, [
        '/', '/about', '/features', '/services', '/news', '/contact', '/partners',
        '/partners/east-africa-schools-sports', ['/partners/serengeti-sports-travel', '/listings/'],
        '/learn', ['/learn', '/learn/'], '/tribes', ['/tribes', '/tribes/'], '/tournaments/afcon_2027', '/tournaments/wc_2026',
        '/for-fans', '/for-partners', '/for-schools', '/login', '/register', '/register/institution', '/forgot-password',
    ]],
    fan: ['fan@tfe.com', [
        '/fan/dashboard', '/fan/budget-calculator', '/fan/tickets', '/fan/tickets/purchases', '/fan/itineraries',
        '/fan/match-schedule', '/fan/journey', ['/fan/journey', '/fan/bookings/'], '/fan/loan-applications', '/fan/savings-goals',
        '/fan/wallet', '/fan/virtual-card', '/fan/tribes', ['/fan/tribes', '/fan/tribes/'], '/fan/feed', '/fan/stories',
        '/fan/events', '/fan/activities', '/fan/store', '/fan/predict-win', '/fan/communication', '/fan/contact',
        '/fan/profile', '/fan/security',
    ]],
    partner: ['partner@tfe.com', [
        '/partner/dashboard', '/partner/listings', '/partner/requests', ['/partner/requests', '/partner/requests/'],
        '/partner/analytics', '/partner/messages', '/partner/profile', '/partner/security',
    ]],
    'finance partner': ['finance@tfe.com', [
        '/partner/dashboard', ['/partner/dashboard', '/partner/loans/'], '/partner/analytics',
    ]],
    'ticketing partner': ['ticketing@tfe.com', [
        '/partner/dashboard', '/partner/tickets', '/partner/tickets/sales', '/partner/pricing', '/partner/hospitality', '/partner/analytics',
    ]],
    institution: ['games@nairobigirls.sc.ke', ['/institution/dashboard', '/institution/profile', '/fan/itineraries', '/fan/security']],
    admin: ['admin@tfe.com', [
        '/admin/dashboard', '/admin/analytics', '/admin/users', '/admin/partners', ['/admin/partners', '/admin/partners/'],
        '/admin/listing-approvals', '/admin/tournaments', ['/admin/tournaments', '/admin/tournaments/'], '/admin/content',
        '/admin/media', '/admin/news', '/admin/events', '/admin/announcements', '/admin/messages', '/admin/stories',
        '/admin/tribes', ['/admin/tribes', '/admin/tribes/'], '/admin/ads', '/admin/posts', '/admin/settings', '/admin/health', '/admin/profile', '/admin/security',
    ]],
};

async function scan(page) {
    await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 });
    // The page is up (an institution's shell loads late) and its entrance
    // animations are over: text halfway through a fade fails the contrast
    // check. Endless ones (a pulsing dot) are left out.
    await page.locator('h1:visible').first().waitFor({ timeout: 15000 });
    await page.evaluate(async () => {
        const moving = () => document.getAnimations()
            .some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity);
        const until = Date.now() + 5000;
        for (let still = 0; still < 4 && Date.now() < until;) {
            await new Promise((done) => { setTimeout(done, 100); });
            still = moving() ? 0 : still + 1;
        }
    });
    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .exclude('iframe')
        .analyze();
    const found = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`);
    const headings = await page.locator('h1:visible').count();
    if (headings !== 1) found.push(`${headings} main headings (h1), not 1`);
    return found;
}

/** What breaks the dashboard layout on this page (nothing on a public one). */
async function layout(page) {
    return page.evaluate(async () => {
        const root = document.documentElement;
        const wrong = [];
        // A phone's window grows with what overflows it, its screen does not.
        // Scrolled too: the header then takes the page's title in.
        const width = Math.min(window.innerWidth, window.screen.width);
        const sideways = () => root.scrollWidth > width + 1
            || [...document.querySelectorAll('#header *')].some((el) => el.offsetWidth && el.getBoundingClientRect().right > width + 1);
        window.scrollTo({ top: root.scrollHeight, behavior: 'instant' });
        await new Promise((done) => { setTimeout(done, 300); });
        const scrolled = sideways();
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (scrolled || sideways()) wrong.push('the page scrolls sideways');
        if (!document.querySelector('.tfe-kit-shell')) return wrong;
        const card = document.querySelector('[data-section-card]');
        if (!card) return [...wrong, 'no content card'];
        const body = card.querySelector('[data-scroll-region]');
        if (body.scrollWidth > body.clientWidth + 1) wrong.push('the card scrolls sideways');
        if (window.innerWidth < 1024) return wrong;
        if (!document.querySelector('[data-side-panel]')?.getBoundingClientRect().width) wrong.push('no side panel');
        if (root.scrollHeight > window.innerHeight + 1) wrong.push('the page scrolls, not the card');
        if (card.getBoundingClientRect().bottom > window.innerHeight) wrong.push('the card runs past the window');
        return wrong;
    });
}

async function openFirst(page, [list, part]) {
    await page.goto(list);
    const link = page.locator(`main a[href*="${part}"], .page-wrapper a[href*="${part}"]`).first();
    const row = page.locator('main tbody tr button').first();
    await link.or(row).first().waitFor({ state: 'attached' });
    if (await link.count()) {
        await page.goto(await link.getAttribute('href'));
    } else {
        await row.click();
        await page.locator(`a[href*="${part}"]:visible`).first().click();
        await page.waitForURL((url) => url.pathname.startsWith(part) && url.pathname.length > part.length);
    }
}

// Small groups, so that a role's pages are shared out between the workers.
const GROUP = 6;
test.describe.configure({ mode: 'parallel' });

for (const [role, [email, pages]] of Object.entries(PAGES)) {
    for (let from = 0; from < pages.length; from += GROUP) {
        test(`${role} pages are accessible and keep the layout (${from / GROUP + 1})`, async ({ page }) => {
            test.setTimeout(120_000);
            if (email) await signIn(page, email);
            const found = {};
            for (const entry of pages.slice(from, from + GROUP)) {
                if (Array.isArray(entry)) await openFirst(page, entry);
                else await page.goto(entry);
                const v = await scan(page);
                v.push(...await layout(page));
                if (v.length) found[Array.isArray(entry) ? entry[1] : entry] = v;
            }
            expect(found).toEqual({});
        });
    }
}
