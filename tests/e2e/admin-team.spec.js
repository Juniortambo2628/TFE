import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signIn, watchErrors } from './helpers';

// The admins work together through the OKJT kit (Dec 2026): Share, who is
// online, and the version history. Two people, one of them invited here.
const ready = (page) => page.locator('.tfe-kit-shell[data-role="admin"] #header').waitFor();
const heartbeat = (page) => page.waitForResponse((r) => r.url().endsWith('/admin/collaboration/heartbeat') && r.ok());
/** Serious or critical findings of axe in what is open, once it has stopped moving. */
async function findings(page) {
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    return violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
}

test('an owner invites a viewer, who sets a password, is seen online and changes nothing', async ({ page, browser }, testInfo) => {
    test.setTimeout(90_000);
    const email = `invited-${testInfo.project.name}-${Date.now()}@team.test`;
    const title = `Kick-off ${email}`;
    const name = `Amina ${testInfo.project.name}`;
    const errors = watchErrors(page);
    await signIn(page, 'admin@tfe.com');
    await page.goto('/admin/news');
    await ready(page);

    await page.getByRole('button', { name: 'Share dashboard' }).click();
    const share = page.getByRole('dialog');
    await share.getByLabel('Name').fill(name);
    await share.getByLabel('Email').fill(email);
    await share.getByRole('group').getByText('Viewer', { exact: true }).click();
    await share.getByRole('button', { name: 'Send invite' }).click();
    const field = share.getByLabel('Invitation link');
    const link = await field.inputValue();
    // It was white on white: TFE's own field colours are for the dark pages.
    expect(await field.evaluate((el) => getComputedStyle(el).colorScheme)).toBe('light');
    const [r] = (await field.evaluate((el) => getComputedStyle(el).color)).match(/[\d.]+/g).map(Number);
    expect(r).toBeLessThan(120);
    expect(await findings(page)).toEqual([]);
    await page.keyboard.press('Escape');

    // The other person, on the same kind of screen.
    const { defaultBrowserType, ...device } = testInfo.project.use;
    const context = await browser.newContext(device);
    const other = await context.newPage();
    const otherErrors = watchErrors(other);
    await other.goto(link);
    await other.getByLabel('Password', { exact: true }).fill('a-good-password');
    await other.getByLabel('Confirm password').fill('a-good-password');
    await other.getByRole('button', { name: /Set password/ }).click();
    await other.waitForURL(/\/login/);
    await signIn(other, email, 'a-good-password');
    const seen = heartbeat(other);
    await other.goto('/admin/news');
    await ready(other);
    await seen;

    // The owner sees them, and adds an article they can find in the history.
    const beat = heartbeat(page);
    await page.reload();
    await ready(page);
    await beat;
    if (testInfo.project.name !== 'phone') await expect(page.getByText(/(is|are) here too/)).toBeVisible();
    await page.evaluate((t) => window.axios.post('/admin/news', { title: t, content: 'One' }), title);
    await page.reload();
    await page.getByRole('button', { name: 'Version history' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByText(title)).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Restore this version' }).first()).toBeVisible();
    expect(await findings(page)).toEqual([]);
    await page.keyboard.press('Escape');

    // A viewer reads the history but restores nothing, and a change is refused.
    await other.reload();
    await ready(other);
    await other.getByRole('button', { name: 'Version history' }).click();
    await expect(other.getByRole('dialog').getByText(title)).toBeVisible();
    await expect(other.getByRole('dialog').getByRole('button', { name: 'Restore this version' })).toHaveCount(0);
    expect(await other.evaluate(() => window.axios.post('/admin/news', { title: 'No', content: 'x' }, { headers: { Accept: 'application/json' } }).catch((e) => e.response.status))).toBe(403);

    // Taking their access away again.
    await page.getByRole('button', { name: 'Share dashboard' }).click();
    const row = page.getByRole('dialog').locator('li', { hasText: email });
    await row.getByRole('button', { name: `Remove ${name}` }).click();
    await page.getByRole('button', { name: 'Remove access' }).last().click();
    await expect(row).toHaveCount(0);
    expect((await other.goto('/admin/news')).status()).toBe(403);
    await context.close();
    expect([...errors, ...otherErrors]).toEqual([]);
});

test('the header’s buttons never lie over each other on a phone', async ({ page }) => {
    await signIn(page, 'admin@tfe.com');
    for (const [width, y] of [[320, 0], [360, 0], [360, 600]]) {
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/admin/users');
        await ready(page);
        await page.waitForFunction(() => window.tfeLoaderFinished === true);
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await expect.poll(() => page.evaluate(() => {
            const boxes = [...document.querySelectorAll('#header :is(button, a)')].map((el) => el.getBoundingClientRect()).filter((b) => b.width)
                .sort((a, b) => a.left - b.left);
            return boxes.every((b, i) => b.right <= window.innerWidth && (!i || b.left >= boxes[i - 1].right - 1));
        }), { message: `${width}px, scrolled ${y}` }).toBe(true);
    }
});
