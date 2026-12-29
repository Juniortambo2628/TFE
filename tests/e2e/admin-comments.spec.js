import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectFooterVisible, signIn, watchErrors } from './helpers';

// Comments between admins on a record (Dec 2026).
test('an admin comments on an article, replies, and takes one back', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    const title = `Comments ${testInfo.project.name} ${Date.now()}`;
    await signIn(page, 'admin@tfe.com');
    await page.goto('/admin/news');
    await page.locator('.tfe-kit-shell').waitFor();
    await page.evaluate((t) => window.axios.post('/admin/news', { title: t, content: 'One' }), title);
    await page.goto(`/admin/news?search=${encodeURIComponent(title)}`);

    await page.locator('tbody tr').first().click();
    await page.getByRole('button', { name: 'Comments', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('No comments yet.')).toBeVisible();
    await dialog.getByLabel('Add a comment').fill('Is the date right?\nIt says Sunday.');
    await dialog.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(dialog.getByText('Is the date right?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Reply', exact: true }).click();
    await dialog.getByLabel(/^Reply to/).fill('It is now.');
    await dialog.locator('.tfe-modal__foot').getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(dialog.locator('ul ul').getByText('It is now.')).toBeVisible();

    await expectFooterVisible(page);
    const { violations } = await new AxeBuilder({ page }).include('.tfe-modal').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('thread.png') });

    // Deleted, undone, then deleted for good as the comments are closed.
    const theReply = dialog.locator('ul ul li');
    await theReply.getByRole('button', { name: 'Delete' }).click();
    await expect(theReply).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(theReply).toHaveCount(1);
    await theReply.getByRole('button', { name: 'Delete' }).click();
    const gone = page.waitForResponse((r) => r.request().method() === 'DELETE' && r.ok());
    await dialog.locator('.tfe-modal__foot').getByRole('button', { name: 'Close' }).click();
    await gone;

    // The count beside the name, and the address the bell leads to.
    await expect(page.locator('.admin-comment-count')).toHaveText(/1 comment/);
    const id = await page.evaluate(async () => Object.keys((await window.axios.get('/admin/comments/counts?on=news')).data.data).pop());
    await page.goto(`/admin/news?comments=${id}`);
    await expect(page.getByRole('dialog').getByText('Is the date right?')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/admin\/news$/);
    expect(errors).toEqual([]);
});
