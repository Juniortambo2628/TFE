import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

const active = (page) => page.evaluate(() => [...document.styleSheets]
    .filter((s) => s.ownerNode?.dataset?.shell && s.media.mediaText !== 'not all')
    .map((s) => s.ownerNode.dataset.shell)
    .filter((v, i, a) => a.indexOf(v) === i));

// The kit's pages (dashboards, the site, signing in) share one stylesheet set,
// and the document is not reloaded between them.
test('signing in and leaving for the site keep the right stylesheets', async ({ page }) => {
    await page.goto('/login');
    await expect.poll(() => active(page)).toEqual(['dashboard']);
    await signIn(page, 'joseph@tfe.com');
    await expect(page.locator('.tfe-dv2').first()).toBeVisible();
    await expect.poll(() => active(page)).toEqual(['dashboard']);

    // The site's own pages are on the kit, which takes the dashboards' set.
    await page.locator('footer a[href$="/about"]').first().evaluate((a) => a.click());
    await page.waitForURL(/\/about$/);
    await expect(page.locator('#hero h1')).toBeVisible();
    await expect.poll(() => active(page)).toEqual(['dashboard']);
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
