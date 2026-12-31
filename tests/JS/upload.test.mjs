import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accepts, isVideo } from '../../resources/js/lib/upload.js';
import { IMAGE_MIMES, MEDIA_ACCEPT, VIDEO_MIMES } from '@okjt/ui/helpers';

test('a dropped file is held to the same types as a picked one', () => {
    assert.ok(accepts(MEDIA_ACCEPT.image, { type: 'image/png' }));
    assert.ok(!accepts(MEDIA_ACCEPT.image, { type: 'image/svg+xml' }));
    assert.ok(!accepts(MEDIA_ACCEPT.image, { type: 'video/mp4' }));
    assert.ok(!accepts(MEDIA_ACCEPT.media, { type: '' }));
});

test('a clip is known by its type, or its address', () => {
    assert.ok(isVideo({ type: 'video/quicktime' }));
    assert.ok(!isVideo({ type: 'image/gif' }));
    assert.ok(isVideo('/storage/stories/a.MP4?v=2'));
    assert.ok(!isVideo('/storage/mp4.jpg'));
    assert.ok(!isVideo(null));
});

test('a file input offers exactly the types the server takes', () => {
    const php = readFileSync(new URL('../../app/Services/MediaLibraryService.php', import.meta.url), 'utf8');
    const listed = (name) => php.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].match(/[a-z]+\/[a-z0-9+]+/g);
    assert.deepEqual(IMAGE_MIMES, listed('IMAGE_MIMES'));
    assert.deepEqual(VIDEO_MIMES, listed('VIDEO_MIMES'));
});
