import { test, expect } from '@playwright/test';
import { signIn, expectFooterVisible } from './helpers';

// On a phone the dashboard tab bar was drawn over the bottom of every dialog,
// covering its buttons. The helper checks the footer is on screen; this checks
// that nothing lies on top of it.
const CASES = [
    ['fan', 'samir@tfe.com', '/fan/security', /Toggle two-factor/],
    ['partner', 'partner@tfe.com', '/partner/security', /Toggle two-factor/],
    ['admin', 'admin@tfe.com', '/admin/security', /Toggle two-factor/],
];

for (const [role, email, path, opener] of CASES) {
    test(`${role}: a dialog's buttons can be reached`, async ({ page }) => {
        await signIn(page, email);
        await page.goto(path);
        await page.getByRole('button', { name: opener }).click();
        await expect(page.locator('.tfe-modal__foot')).toBeVisible();
        await page.waitForTimeout(400);
        await expectFooterVisible(page);
        const covered = await page.locator('.tfe-modal__foot button').evaluateAll((buttons) => buttons
            .filter((b) => {
                const r = b.getBoundingClientRect();
                return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })
            .map((b) => b.textContent.trim()));
        expect(covered).toEqual([]);
        // Cancelling changes nothing on the account.
        await page.locator('.tfe-modal__foot').getByRole('button', { name: 'Cancel' }).click();
        await expect(page.locator('.tfe-modal__foot')).toHaveCount(0);
    });
}
