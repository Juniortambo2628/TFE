import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchErrors } from './helpers';

// The sign-in pages on the OKJT kit (Layouts/AuthLayout): the kit draws them,
// TFE's own routes answer.

async function readable(page) {
    // Text halfway through the card's fade fails the contrast check.
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.auth-page > div')).opacity)).toBe('1');
    await expect(page.locator('#nprogress')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
}

test('a wrong password says so, and stays on the page', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/login');
    await page.getByLabel('Email').fill(`nobody${Date.now()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('do not match');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('not-the-password');
    await readable(page);
    expect(errors).toEqual([]);
});

test('an expired reset link is refused beside the email', async ({ page }) => {
    await page.goto('/reset-password/not-a-token?email=fan%40tfe.com');
    await expect(page.getByLabel('Email')).toHaveValue('fan@tfe.com');
    await page.getByLabel('New password').fill('Sup3r-secret-pass');
    await page.getByLabel('Confirm password').fill('Sup3r-secret-pass');
    await page.getByRole('button', { name: 'Reset password' }).click();
    await expect(page.locator('#reset-email-error')).toContainText('invalid');
    await readable(page);
});

test('a school signs up, one step at a time', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/register/institution');
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await page.getByLabel('Institution name').fill('Test High School');
    await page.getByLabel('Country').fill('Kenya');
    // Enter moves on rather than sending the form.
    await page.getByLabel('Country').press('Enter');

    await expect(page.getByText('Step 2 of 3').first()).toBeAttached();
    await page.getByLabel('First name').fill('Asha');
    await page.getByLabel('Last name').fill('Otieno');
    await page.getByLabel('Their role').fill('Head of Games');
    await readable(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByLabel('Institution email').fill('games@nairobigirls.sc.ke');
    await page.getByLabel('Password', { exact: true }).fill('Sup3r-secret-pass');
    await page.getByLabel('Confirm password').fill('Sup3r-secret-pass');
    await page.getByLabel(/authorised to act/).check();
    await page.locator('#ri-terms').check();
    const create = page.getByRole('button', { name: 'Create institution account' });
    await create.click();
    // That address is taken: the page says so and keeps the answers.
    await expect(page.locator('#ri-email-error')).toContainText('taken');
    await readable(page);

    await page.getByLabel('Institution email').fill(`school${Date.now()}@example.com`);
    await create.click();
    await page.waitForURL((url) => !url.pathname.startsWith('/register'));
    expect(errors).toEqual([]);
});

test('signing up offers whole addresses and says when one is taken', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Email').fill('fan@g');
    await page.getByRole('button', { name: '@gmail.com' }).click();
    await expect(page.getByLabel('Email')).toHaveValue('fan@gmail.com');
    await page.getByLabel('Email').fill('fan@tfe.com');
    await expect(page.locator('#email-error')).toContainText('already taken');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('[data-sonner-toast]')).toContainText('required personal fields');
});
