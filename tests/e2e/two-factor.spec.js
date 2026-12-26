import { createHmac } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

/** The code an authenticator app shows for a base32 secret (RFC 6238). */
function appCode(secret) {
    const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
    const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const mac = createHmac('sha1', key).update(counter).digest();
    const at = mac[19] & 15;
    return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}

test('two-factor: set up, lose the phone, sign in with a recovery code', async ({ page }, testInfo) => {
    // Accounts no other test signs in with.
    const email = testInfo.project.name === 'phone' ? 'fatima@tfe.com' : 'tunde@tfe.com';
    await signIn(page, email);
    await page.goto('/fan/security');

    const answer = page.waitForResponse((r) => r.url().endsWith('/fan/security') && (r.headers()['content-type'] || '').includes('json'));
    await page.getByRole('button', { name: 'Toggle two-factor authentication' }).click();
    const { secret } = (await (await answer).json()).props.flash.two_factor_setup;

    const dialog = page.getByRole('dialog');
    await dialog.locator('#twofa-code').fill('000000');
    await dialog.getByRole('button', { name: /Confirm/ }).click();
    await expect(dialog.getByRole('alert')).toContainText('Invalid verification code');
    await expect(dialog.locator('.twofa-modal__qr svg')).toBeVisible();

    await dialog.locator('#twofa-code').fill(appCode(secret));
    await dialog.getByRole('button', { name: /Confirm/ }).click();
    await expect(dialog.locator('.recovery-codes li')).toHaveCount(8);
    const code = await dialog.locator('.recovery-codes li').first().textContent();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/2fa-${testInfo.project.name}.png` });
    await dialog.getByRole('button', { name: 'I have saved them' }).click();
    await expect(page.getByText('8 left.')).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, email);
    await page.waitForURL(/two-factor-challenge/);
    await page.getByRole('button', { name: /Lost your phone/ }).click();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/2fb-${testInfo.project.name}.png` });
    await page.locator('#recovery_code').fill(code);
    await page.getByRole('button', { name: /Verify/ }).click();
    await page.waitForURL(/\/fan\/dashboard/);

    // Leave the account as it was.
    await page.goto('/fan/security');
    await expect(page.getByText('7 left.')).toBeVisible();
    await page.getByRole('button', { name: 'Toggle two-factor authentication' }).click();
    const off = page.getByRole('dialog');
    await off.locator('#disable-2fa-code').fill('000000');
    await off.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(off.getByRole('alert')).toContainText('That code is not right');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/2fc-${testInfo.project.name}.png` });
    await off.locator('#disable-2fa-code').fill(appCode(secret));
    await off.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(page.getByText('8 left.')).toHaveCount(0);
});
