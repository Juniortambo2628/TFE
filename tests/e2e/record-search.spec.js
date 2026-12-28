import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

// The header search finds each role's own records and opens them.
const ROLES = [
    { role: 'a fan', email: 'grace@tfe.com', words: 'nairobi', group: 'Tickets', opens: /\/fan\/tickets\?search=/, box: 'Team, ground or city…' },
    { role: 'a travel partner', email: 'partner@tfe.com', words: 'final', group: 'Requests', opens: /\/partner\/requests\/\d+/ },
    { role: 'a ticketing partner', email: 'ticketing@tfe.com', words: 'TFE-DEMO-001', group: 'Sales', opens: /\/partner\/tickets\/sales\?search=TFE-DEMO-001/, box: 'Search orders, fans or matches' },
    { role: 'a school', email: 'games@nairobigirls.sc.ke', words: 'afcon', group: 'Trips', opens: /\/fan\/budget-calculator\?id=\d+/ },
];

for (const { role, email, words, group, opens, box } of ROLES) {
    test(`${role} finds a record from the header`, async ({ page }) => {
        const errors = watchErrors(page);
        await signIn(page, email);
        await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 });
        await page.locator('#header').getByRole('button', { name: /search/i }).click();
        const search = page.locator('.okjt-search');
        await search.locator('input').fill(words);
        await search.getByRole('group', { name: group }).getByRole('option').first().click();
        await page.waitForURL(opens);
        // A list opens on the record that was picked.
        if (box) await expect(page.getByPlaceholder(box)).not.toHaveValue('');
        expect(errors).toEqual([]);
    });
}
