import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

// Every page takes the same stylesheets, so going between signing in, a
// dashboard and the site drops none of them.
const linked = (page) => page.evaluate(() => [...document.styleSheets]
    .filter((s) => s.href?.startsWith(location.origin) && s.cssRules.length)
    .map((s) => new URL(s.href).pathname));

test('signing in and leaving for the site keep the same stylesheets', async ({ page }) => {
    await page.goto('/login');
    const first = await linked(page);
    expect(first.length).toBeGreaterThan(1);
    await signIn(page, 'joseph@tfe.com');
    await expect(page.locator('.tfe-dv2').first()).toBeVisible();
    const signedIn = await linked(page);
    expect(signedIn).toEqual(expect.arrayContaining(first.filter((f) => /font-awesome|\/app-/.test(f))));

    await page.locator('footer a[href$="/about"]').first().evaluate((a) => a.click());
    await page.waitForURL(/\/about$/);
    await expect(page.locator('#hero h1')).toBeVisible();
    expect(await linked(page)).toEqual(expect.arrayContaining(signedIn));
    await page.goBack();
    await expect(page.locator('.tfe-dv2').first()).toBeVisible();
});

test('a tribe on the profile opens', async ({ page }) => {
    await signIn(page, 'joseph@tfe.com');
    const errors = watchErrors(page);
    await page.goto('/fan/profile');
    await page.locator('main').getByRole('button', { name: /^Tribes/ }).click();
    await page.locator('main a[href*="/fan/tribes/"]').first().click();
    await page.waitForURL(/\/fan\/tribes\/\d+$/);
    expect(errors).toEqual([]);
});

test('the terms can be read before agreeing to them', async ({ page }) => {
    // An account with no team yet, which is who the page is for.
    await signIn(page, 'partner@tfe.com');
    await page.goto('/register/complete');
    await page.getByRole('button', { name: 'Terms & Conditions' }).click();
    await expect(page.getByRole('dialog')).toContainText('Terms of Service');
    await expect(page.locator('#terms')).not.toBeChecked();
});
