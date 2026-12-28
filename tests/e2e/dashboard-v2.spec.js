import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

// Every role's dashboard is the OKJT kit's: its shell, its page layout, its
// toolbar. Each project signs in as its own demo fan.
const FAN = { desktop: 'grace@tfe.com', phone: 'samir@tfe.com' };
const TOOLS = '[aria-label="Tools for this page"]';
const isPhone = (info) => info.project.name === 'phone';
async function settled(page) {
    await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 });
    await page.locator('h1:visible').first().waitFor();
}

test('a fan page: the menu, the toolbar, search and the side panel', async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await signIn(page, FAN[testInfo.project.name] || FAN.desktop);
    await page.goto('/fan/tickets');
    await settled(page);
    await expect(page.locator('h1')).toHaveText('Matchday tickets');

    // The page's own actions and its search are on the floating toolbar.
    const tools = page.locator(TOOLS);
    await expect(tools.getByRole('link', { name: 'My tickets' })).toBeVisible();
    const cards = page.locator('.ticket-card');
    await expect(cards.first()).toBeVisible();
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);
    const find = tools.getByPlaceholder('Team, ground or city…');
    await find.fill('zzzz-no-such-match');
    await expect(cards).toHaveCount(0);
    await expect(page.getByText('No matches found')).toBeVisible();
    await find.fill('');
    await expect(cards).toHaveCount(total);

    const tabs = page.locator('nav[aria-label="Dashboard tabs"]');
    if (isPhone(testInfo)) {
        for (const label of ['Home', 'Plan', 'Trips', 'Tickets', 'Menu']) {
            await expect(tabs.getByText(label, { exact: true })).toBeVisible();
        }
        await expect(tabs.locator('[aria-current="page"]')).toHaveText('Tickets');
        // The toolbar sits above the tab bar, not under it.
        const bar = await tabs.boundingBox();
        const box = await tools.boundingBox();
        expect(box.y + box.height).toBeLessThanOrEqual(bar.y);

        await tabs.getByText('Menu', { exact: true }).click();
        await expect(page.locator('nav[aria-label="Main"]').getByText('Match Schedule', { exact: true })).toBeInViewport();
    } else {
        await expect(tabs).toBeHidden();
        await expect(page.locator('nav[aria-label="Main"] a[aria-current="page"]')).toContainText('Tickets');
        await expect(page.locator('aside[data-side-panel]')).toContainText('All matches');
    }
    expect(errors).toEqual([]);
});

test('old /v2 addresses land on the plain pages, which are v2 and indexable', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/v2/about');
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/);
    await expect(page.locator('#hero h1')).toBeVisible();

    // Links stay on the plain addresses: nothing is rewritten back to /v2.
    await page.goto('/partners');
    await expect(page.locator('main a[href*="/partners/"]').first()).toBeVisible();
    await page.locator('main a[href*="/partners/"]').first().click();
    await expect(page).toHaveURL(/\/partners\/[a-z0-9-]+$/);
    expect(page.url()).not.toContain('/v2/');

    const listing = page.locator('a[href*="/listings/"]').first();
    if (await listing.count()) {
        await listing.click();
        await expect(page).toHaveURL(/\/listings\/\d+$/);
        await expect(page.locator('.listing-page__aside')).toBeVisible();
    }
    expect(errors).toEqual([]);
});

// UX plan (Nov 2026): on a phone a ticket's price and Buy are on the first
// screen, clear of the toolbar and the tab bar.
test('ticket price and Buy are on the first screen on a phone', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone layout');
    await signIn(page, FAN.phone);
    await page.goto('/fan/tickets');
    await settled(page);
    const buy = page.locator('.ticket-card').first().getByRole('button', { name: /Buy tickets/ });
    const box = await buy.boundingBox();
    const bar = await page.locator(TOOLS).boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
});

// UX plan (Nov 2026): one bottom clearance for every dashboard page, so the
// end of a page is never under the page toolbar or the tab bar. From 1024px the
// page fits the window instead (a11y.spec.js checks that) and has no footer.
test('the end of each page sits above the floating bars', async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), 'a larger screen fits the page');
    await signIn(page, FAN[testInfo.project.name] || FAN.desktop);
    for (const path of ['/fan/dashboard', '/fan/tickets', '/fan/itineraries', '/fan/budget-calculator', '/fan/tribes']) {
        await page.goto(path);
        // The first-visit intro splash holds the page still until it ends.
        await settled(page);
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await page.waitForTimeout(400);
        // Every dashboard page ends with the site footer (Nov 2026). Its last
        // readable row (links, copyright) must clear the bars; the wordmark
        // band under it is decoration and may run beneath them.
        const last = await page.evaluate(() => {
            const el = document.querySelector('.tfe-footer .tfe-footer__meta');
            return el ? el.getBoundingClientRect().bottom : 0;
        });
        expect(last, `${path}: footer present`).toBeGreaterThan(0);
        const bars = await page.evaluate((tools) => [...document.querySelectorAll(`${tools}, nav[aria-label="Dashboard tabs"]`)]
            .filter((el) => el.offsetHeight > 0)
            .map((el) => el.getBoundingClientRect().top), TOOLS);
        expect(bars.length, `${path}: bars`).toBeGreaterThan(0);
        for (const top of bars) expect(last, path).toBeLessThanOrEqual(top + 1);
    }
});

// A page with no sections of its own has the shared panel, which leads with
// the fan's next step, the same one the dashboard shows.
test('the side panel shows the next step', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'wide screens only');
    await signIn(page, FAN.desktop);
    await page.goto('/fan/wallet');
    const panel = page.locator('aside[data-side-panel]');
    await expect(panel.getByText('Next step')).toBeVisible();
    await expect(panel.locator('.tfe-dv2-panel__next a')).toHaveAttribute('href', /\/fan\//);
});

// One header (Nov 2026): Back shows on every inner page, not on home.
test('Back on inner pages, not on home, and the site footer on a phone', async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await signIn(page, FAN[testInfo.project.name] || FAN.desktop);
    await page.goto('/fan/dashboard');
    await settled(page);
    const back = page.locator('#header .tfe-backnav-header');
    await expect(page.locator('#header button[aria-label=Notifications]')).toBeVisible();
    await expect(back).toHaveCount(0);

    // Arriving straight on an inner page (no history in this visit), Back
    // climbs to its parent.
    await page.goto('/fan/itineraries');
    await expect(back).toBeVisible();
    await back.click();
    await page.waitForURL((u) => u.pathname !== '/fan/itineraries');

    if (isPhone(testInfo)) await expect(page.locator('.tfe-footer__meta')).toContainText('Log out');
    expect(errors).toEqual([]);
});

test('signed in, public pages have the bell and envelope at every width', async ({ page }, testInfo) => {
    await signIn(page, FAN[testInfo.project.name] || FAN.desktop);
    await page.goto('/partners');
    await expect(page.locator('.okjt-site-nav button[aria-label=Notifications]')).toBeVisible();
    await expect(page.locator('.okjt-site-nav button[aria-label=Messages]')).toBeVisible();
});
