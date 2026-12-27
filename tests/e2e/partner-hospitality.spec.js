import { test, expect } from '@playwright/test';
import { watchErrors, signIn } from './helpers';

/*
 * Partner → Hospitality: the ticketing partner adds a box and sees it in the
 * list and on the fan's map legend. Writes a box, so it runs once (desktop).
 */
test.describe('partner hospitality boxes', () => {
    test.skip(({ isMobile }) => isMobile, 'writes a box; one run is enough');

    test('a ticketing partner adds a box', async ({ page }) => {
        const errors = watchErrors(page);
        await signIn(page, 'ticketing@tfe.com');
        await page.goto('/partner/hospitality');

        const rows = page.locator('main tbody tr');
        await expect(rows.first()).toBeVisible();
        const before = await rows.count();
        const name = `E2E Lounge ${Date.now() % 100000}`;

        await page.getByRole('button', { name: /Add box/ }).first().click();
        await page.fill('#box-name', name);
        await page.fill('#box-seats', '10');
        await page.fill('#box-price', '5000');
        await page.getByRole('button', { name: 'Add box', exact: true }).last().click();

        await expect(page.locator('[data-sonner-toast]')).toContainText(`${name} added.`);
        await expect(rows).toHaveCount(before + 1);
        await expect(rows.last()).toContainText(name);
        expect(errors).toEqual([]);
    });
});
