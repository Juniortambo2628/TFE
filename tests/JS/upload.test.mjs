import test from 'node:test';
import assert from 'node:assert/strict';
import { accepts, isVideo } from '../../resources/js/lib/upload.js';
import { MEDIA_ACCEPT } from '../../resources/js/lib/media.js';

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
