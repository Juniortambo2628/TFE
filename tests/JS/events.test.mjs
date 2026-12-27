import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_KINDS, eventKind } from '../../resources/js/lib/events.js';

test('stored event types land in the kind the side panel lists them under', () => {
    for (const [type, kind] of [
        ['match', 'match'], ['match_event', 'match'], ['Tournament', 'match'], ['watch_party', 'watch'],
        ['fan_fest', 'festival'], ['Festival', 'festival'], ['community', 'meetup'],
    ]) assert.equal(eventKind({ type })?.id, kind, type);
    assert.equal(eventKind({ type: 'quiz' }), null);
    assert.equal(eventKind({}), null);
    assert.equal(new Set(EVENT_KINDS.map((k) => k.id)).size, EVENT_KINDS.length);
});
