import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

// Kit migration phase 4: the admin runs in the OKJT kit's shell, and its
// Dashboard and Users pages use the kit's page layout (DashboardPage).
async function ready(page) {
    await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 });
    await page.locator('.tfe-kit-shell[data-role="admin"] nav[aria-label="Main"]').waitFor({ state: 'attached' });
}
const isPhone = (info) => info.project.name === 'phone';

test('an admin gets the kit shell, kept mounted across old and new pages', async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await signIn(page, 'admin@tfe.com');
    await ready(page);
    await page.evaluate(() => { window.__kept = true; });
    const nav = isPhone(testInfo) ? page.locator('nav[aria-label="System Admin tabs"]') : page.locator('nav[aria-label="Main"]');
    for (const [label, url] of [['Partners', /\/admin\/partners/], ['Messages', /\/admin\/messages/], ['Dashboard', /\/admin\/dashboard/]]) {
        await nav.getByText(label, { exact: true }).click();
        await page.waitForURL(url);
        await expect(page.locator('.tfe-kit-shell')).toHaveCount(1);
    }
    expect(await page.evaluate(() => window.__kept)).toBe(true);
    expect(errors).toEqual([]);
});

test('the kit pages fit the screen, and Bootstrap leaves their spacing alone', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'a phone scrolls the page');
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, 'admin@tfe.com');
    for (const path of ['/admin/dashboard', '/admin/users']) {
        await page.goto(path);
        await ready(page);
        // The page's entry animation starts a few pixels low; it settles within 220ms.
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), { message: path }).toBeLessThanOrEqual(0);
    }
    // The kit's px-5 is 1.25rem; Bootstrap's is 3rem and used to win.
    const padding = await page.locator('.tfe-kit-page--kit .px-5').first().evaluate((el) => getComputedStyle(el).paddingLeft);
    expect(padding).toBe('20px');
});

test('users: filter by role, search, and open a person', async ({ page }) => {
    const errors = watchErrors(page);
    await signIn(page, 'admin@tfe.com');
    await page.goto('/admin/users');
    await ready(page);

    await page.getByRole('button', { name: /^Partners/ }).or(page.getByRole('tab', { name: /^Partners/ })).first().click();
    await page.waitForURL(/role=partner/);
    await expect(page.locator('tbody tr')).toHaveCount(6);

    await page.getByPlaceholder('Search name or email').fill('simba');
    await page.waitForURL(/search=simba/);
    await expect(page.locator('tbody tr')).toHaveCount(1);

    await page.locator('tbody tr').first().click();
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('Details', { exact: true }).first().click();
    // It opened empty when it was reached from the old grid.
    await expect(dialog.getByLabel('Email')).toHaveValue('airline@tfe.com');
    expect(errors).toEqual([]);
});

test('users: nobody is offered a change to their own access', async ({ page }) => {
    await signIn(page, 'admin@tfe.com');
    await page.goto('/admin/users?role=admin');
    await ready(page);
    await page.locator('tbody tr').filter({ hasText: 'admin@tfe.com' }).click();
    await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /admin$/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('the header search finds a record and opens it', async ({ page }, testInfo) => {
    await page.setViewportSize(isPhone(testInfo) ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await signIn(page, 'admin@tfe.com');
    await ready(page);
    await page.locator('#header').getByRole('button', { name: /search/i }).click();
    const box = page.locator('.okjt-search');
    await box.locator('input').fill('serengeti');
    await expect(box.getByText('Partners', { exact: true })).toBeVisible();
    if (!isPhone(testInfo)) {
        const { x, width } = await box.boundingBox();
        expect(Math.abs(x + width / 2 - 720)).toBeLessThan(10); // centred, not in the corner
    }
    await box.getByText('partner@tfe.com').last().click();
    await page.waitForURL(/\/admin\/partners\/\d+/);
});
