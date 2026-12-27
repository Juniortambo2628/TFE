import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

// Chromium's software authenticator does what a phone or laptop does.
test('passkey: add one, sign in with it, remove it', async ({ page, baseURL }, testInfo) => {
    // Passkeys belong to a name, so localhost rather than 127.0.0.1.
    const email = testInfo.project.name === 'phone' ? 'grace@tfe.com' : 'joseph@tfe.com';
    const site = baseURL.replace('127.0.0.1', 'localhost');
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('WebAuthn.enable');
    await devtools.send('WebAuthn.addVirtualAuthenticator', {
        options: {
            protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
            hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
        },
    });

    await page.goto(`${site}/login`);
    await signIn({ goto: async () => {}, fill: page.fill.bind(page), press: page.press.bind(page), waitForURL: page.waitForURL.bind(page) }, email);
    await page.goto(`${site}/fan/security`);
    await page.getByRole('button', { name: /Register new passkey/ }).click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Passkey registered successfully' })).toBeVisible();

    // With no email typed: the device knows whose passkey it is.
    await page.context().clearCookies();
    await page.goto(`${site}/login`);
    await page.getByRole('button', { name: /passkey/i }).click();
    await page.waitForURL(/\/fan\/dashboard/);

    await page.goto(`${site}/fan/security`);
    await expect(page.locator('.passkey-row')).toHaveCount(1);
    await page.locator('.passkey-row button').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('.passkey-row')).toHaveCount(0);
});
