import { test, expect } from '@playwright/test';
import { watchErrors, signIn } from './helpers';

/*
 * Partner → Pricing: the ticketing partner sets a stand price and it saves.
 * Writes prices, so it runs once (desktop), and puts the old value back.
 */
test.describe('partner seat pricing', () => {
    test.skip(({ isMobile }) => isMobile, 'writes prices; one run is enough');

    test('a ticketing partner sets a stand price', async ({ page }) => {
        const errors = watchErrors(page);
        await signIn(page, 'ticketing@tfe.com');
        await page.goto('/partner/pricing');

        const cell = page.getByLabel('VIP, East Stand price');
        const before = await cell.inputValue();
        const save = page.getByRole('button', { name: 'Save prices' });
        await expect(save).toBeDisabled();

        await cell.fill('275');
        await expect(page.locator('.tfe-form-actions__note')).toContainText('Unsaved changes');
        await save.click();
        await expect(page.locator('[data-sonner-toast]')).toContainText('Prices saved.');
        await expect(cell).toHaveValue('275');

        await cell.fill(before);
        await page.getByRole('button', { name: 'Save prices' }).click();
        await expect(page.locator('[data-sonner-toast]').last()).toContainText('Prices saved.');
        expect(errors).toEqual([]);
    });
});
