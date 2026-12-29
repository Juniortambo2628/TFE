import { test, expect } from '@playwright/test';
import { signIn, watchErrors } from './helpers';

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const drop = (target, name, type) => target.evaluate((el, [b64, n, t]) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n, { type: t }));
    el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
}, [PIXEL, name, type]);

// The one upload field (Components/Common/ImageUpload), on the page that takes clips too.
test('a story: a file is dropped, taken back, picked and posted', async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await signIn(page);
    await page.goto('/fan/stories');
    await page.getByRole('button', { name: 'New story' }).first().click();
    const dialog = page.getByRole('dialog');
    const field = dialog.locator('.tfe-image-upload__drop');
    const post = dialog.getByRole('button', { name: 'Share story' });

    // The keyboard reaches it, and shows where it is.
    const input = dialog.getByLabel('Add a picture or clip');
    await page.keyboard.press('Tab');
    await input.focus();
    await expect(input).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'solid');

    // Not a kind the server takes: nothing is picked, and it says so.
    await drop(field, 'a.svg', 'image/svg+xml');
    await expect(page.getByText(/That kind of file can’t be used here/)).toBeVisible();
    await expect(post).toBeDisabled();

    await drop(field, 'a.mov', 'video/quicktime');
    await expect(dialog.locator('video')).toBeVisible();
    await dialog.getByRole('button', { name: 'Remove clip' }).click();
    await expect(post).toBeDisabled();

    await input.setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(PIXEL, 'base64') });
    await expect(dialog.getByAltText('Preview')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('story.png') });
    await post.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: /My story/ })).toBeVisible();
    expect(errors).toEqual([]);
});
