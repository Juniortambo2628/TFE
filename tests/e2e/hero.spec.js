import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

// The home page's hero, from the site kit's studio pieces (Dec 2026).

test('the home hero puts its message and both actions on the first screen', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 }).catch(() => {});

    const hero = page.locator('#hero');
    await expect(hero.locator('h1')).toBeVisible();
    const plan = hero.getByRole('link', { name: 'Plan my trip' });
    const box = await plan.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height);

    // The tab bar (phones) never covers them.
    const bar = page.locator('.tfe-tabbar');
    if (await bar.isVisible()) {
        expect(box.y + box.height).toBeLessThanOrEqual((await bar.boundingBox()).y);
    }

    await plan.click();
    await expect(page.locator('.tfe-modal')).toBeVisible();
    expect(errors).toEqual([]);
});

// Nothing a public page draws at the top may sit under the logo.
for (const path of ['/', '/partners']) {
    test(`logo clears the first content on ${path}`, async ({ page }) => {
        await page.goto(path);
        const logo = await page.locator('.okjt-site-nav img').first().boundingBox();
        const first = await page.locator('.tfe-studio-crumbs').first().boundingBox();
        expect(first.y).toBeGreaterThanOrEqual(logo.y + logo.height);
    });
}

// "Trip to {city}" names the stadium on screen and opens the planner on that
// stadium's matches (UX review, 2 Nov 2026).
test('Trip to {city} opens the planner on the stadium on screen', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.removeItem('tfe.planner.v1'); } catch {} });
    await page.goto('/');
    await page.waitForFunction(() => window.tfeLoaderFinished === true);
    const trip = page.locator('#hero').getByRole('link', { name: /^Trip to \S/ });
    await trip.hover(); // holds the rolling word on this city
    const stadium = new URL(await trip.getAttribute('href'), page.url()).searchParams.get('venue');
    expect(stadium).toBeTruthy();

    await trip.click();
    await expect(page.locator('.tfe-modal input[type=search]')).toHaveValue(stadium);
    const rows = page.locator('.tfe-modal label small');
    await expect(rows.first()).toContainText(stadium);
    for (const text of await rows.allTextContents()) expect(text).toContain(stadium);
});
