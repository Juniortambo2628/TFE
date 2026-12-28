import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

// Landing page v2 + audience walkthroughs (UX review, 2 Nov 2026, Track C).

test('the landing page is the home page, indexable, and its parts work', async ({ page }) => {
    const errors = watchErrors(page);
    // The comparison-period address still lands here.
    await page.goto('/v2');
    await expect(page).toHaveURL(/\/$/);
    // The first-visit intro splash holds the page still; scrolling waits for it.
    await page.waitForFunction(() => window.tfeLoaderFinished === true, null, { timeout: 15000 });

    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/);
    await expect(page.locator('#hero h1')).toContainText('Follow your team');
    await expect(page.locator('#who').getByRole('link', { name: /^How it works for/i })).toHaveCount(3);
    for (const id of ['questions', 'grounds', 'inside', 'journey', 'trips', 'partners', 'community', 'faq']) {
        await expect(page.locator(`#${id}`)).toHaveCount(1);
    }

    // A trip opens its own page's address.
    await expect(page.locator('#trips a[href*="/listings/"]').first()).toBeAttached();

    // The other questions open.
    const question = page.locator('#faq').getByRole('button').nth(1);
    await question.scrollIntoViewIfNeeded();
    await question.click();
    await expect(question).toHaveAttribute('aria-expanded', 'true');

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    expect(errors).toEqual([]);
});

for (const [audience, cta, href] of [
    ['fans', 'Plan my trip', null],
    ['partners', 'Become a partner', '/contact'],
    ['schools', 'Create an institution account', '/register/institution'],
]) {
    test(`/for-${audience} walks through the steps and ends on its own call to action`, async ({ page }) => {
        const errors = watchErrors(page);
        await page.goto(`/for-${audience}`);

        await expect(page.locator('.tfe-backnav')).toBeVisible();
        for (const id of ['questions', 'steps', 'screens']) await expect(page.locator(`#${id}`)).toHaveCount(1);
        await expect(page).toHaveTitle(/The Football Experience$/);
        await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/);
        const action = page.locator('main ~ *, main').getByRole('link', { name: cta }).last();
        await expect(action).toBeVisible();
        if (href) {
            await expect(action).toHaveAttribute('href', new RegExp(`${href}$`));
        } else {
            // The planner opens where the visitor is.
            await page.locator('main').getByRole('link', { name: cta }).first().click();
            await expect(page.locator('.tfe-modal')).toBeVisible();
            expect(new URL(page.url()).pathname).toBe(`/for-${audience}`);
        }
        expect(errors).toEqual([]);
    });
}

test('a page with sections keeps its bar, Back and menu within reach', async ({ page }, info) => {
    await page.goto('/partners/serengeti-sports-travel');
    // The first-visit intro holds the page still: a chip clicked under it goes nowhere.
    await page.waitForFunction(() => window.tfeLoaderFinished === true);
    const bar = page.getByRole('navigation', { name: 'On this page' });
    await bar.getByRole('link').nth(2).click();
    // The bar sticks right under the header, and Back moves into it.
    await expect.poll(() => page.evaluate(() => {
        const nav = document.querySelector('.okjt-site-nav').getBoundingClientRect();
        const strip = document.querySelector('.okjt-section-nav').getBoundingClientRect();
        return Math.abs(strip.top - nav.bottom);
    })).toBeLessThan(12);
    await expect(page.locator('#tfe-header-back .tfe-backnav-header')).toBeVisible();

    if (info.project.name !== 'phone') return;
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.locator('.okjt-site-nav').getByRole('link', { name: 'Learn' }).last();
    await expect(menu).toBeVisible();
    await menu.click();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(page.locator('#hero h1')).toBeVisible();
});
