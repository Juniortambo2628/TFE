import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

/*
 * The notice after an action. Inertia keeps an unchanged prop as the same
 * object, so the same message twice in a row needs its own id to show again.
 */
test.describe('notices', () => {
    test.skip(({ isMobile }) => isMobile, 'writes prices; one run is enough');

    test.beforeEach(async ({ page }) => {
        await signIn(page, 'ticketing@tfe.com');
        await page.goto('/partner/pricing');
    });

    const saved = (page) => page.locator('[data-sonner-toast]').filter({ hasText: 'Prices saved.' });

    test('saving twice says so twice', async ({ page }) => {
        const cell = page.getByLabel('Upper, East Stand price');
        const before = await cell.inputValue();

        for (const price of ['61', before]) {
            await cell.fill(price);
            await page.getByRole('button', { name: 'Save prices' }).click();
            await expect(saved(page)).toHaveCount(1);
            await expect(saved(page)).toHaveCount(0, { timeout: 15000 });
        }
    });

    test('a form sent after the session ended says so', async ({ page }) => {
        await page.route('**/partner/pricing/**', (route) => (route.request().method() === 'GET'
            ? route.continue()
            : route.fulfill({ status: 419, contentType: 'text/html', body: '<h1>Page Expired</h1>' })));
        await page.getByLabel('Upper, East Stand price').fill('62');
        await page.getByRole('button', { name: 'Save prices' }).click();
        await expect(page.locator('[data-sonner-toast]')).toContainText('Your session expired');
        await expect(page.locator('dialog[open]')).toHaveCount(0);
    });
});
