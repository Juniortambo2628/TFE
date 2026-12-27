import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

// These three used the browser's own confirm(). The request is caught before
// it reaches the server, so the seeded data stays as it is.
async function asksFirst(page, { opener, title, confirm, method, url }) {
    const sent = [];
    page.on('dialog', (d) => { throw new Error(`browser pop-up: ${d.message()}`); });
    await page.route(url, (route) => {
        if (route.request().method() !== method) return route.continue();
        sent.push(route.request().url());
        return route.abort();
    });

    const dialog = page.getByRole('dialog');
    await opener.click();
    await expect(dialog).toContainText(title);
    await dialog.locator('.tfe-modal__foot button').first().click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([]);

    await opener.click();
    await dialog.getByRole('button', { name: confirm, exact: true }).click();
    await expect.poll(() => sent.length).toBe(1);
    await expect(dialog).toHaveCount(0);
}

test('partner: deleting a listing asks in a TFE dialog', async ({ page }) => {
    await signIn(page, 'partner@tfe.com');
    await page.goto('/partner/listings');
    await page.locator('tbody tr').first().click();
    await asksFirst(page, {
        opener: page.getByRole('button', { name: 'Delete', exact: true }).first(),
        title: /Delete ".+"\?/, confirm: 'Delete', method: 'DELETE', url: /\/partner\/listings\/\d+/,
    });
});

test('fan: withdrawing a financing request asks in a TFE dialog', async ({ page }) => {
    await signIn(page, 'samir@tfe.com');
    await page.goto('/fan/loan-applications');
    await asksFirst(page, {
        opener: page.getByRole('button', { name: 'Withdraw', exact: true }).first(),
        title: 'Withdraw this application?', confirm: 'Withdraw', method: 'DELETE', url: /\/fan\/loan-applications\/\d+/,
    });
});

test('admin: a listing is taken down, then restored through a TFE dialog', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'phone', 'changes a listing, so one run at a time');
    page.on('dialog', (d) => { throw new Error(`browser pop-up: ${d.message()}`); });
    await signIn(page, 'admin@tfe.com');
    await page.goto('/admin/listing-approvals');
    const name = await page.locator('tbody tr').last().locator('.dash-name__text > span').textContent();
    await page.locator('tbody tr').last().click();
    await page.getByRole('button', { name: 'Take down', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#td-notes').fill('Test');
    await dialog.getByRole('button', { name: 'Take down' }).click();
    await expect(dialog).toHaveCount(0);

    await page.goto('/admin/listing-approvals?status=taken_down');
    const card = page.locator('tbody tr').filter({ hasText: name });
    await card.click();
    await page.getByRole('button', { name: 'Put back', exact: true }).click();
    await expect(dialog).toContainText(`Put “${name}” back?`);
    await dialog.getByRole('button', { name: 'Put back', exact: true }).click();
    await expect(card).toHaveCount(0);
});
