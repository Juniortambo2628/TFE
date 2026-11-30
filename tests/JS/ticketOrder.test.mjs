import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdLeft, formatHoldLeft, HOLD_MINUTES } from '../../resources/js/lib/ticketOrder.js';

test('the hold counts down in whole seconds and never below zero', () => {
    const now = Date.parse('2026-11-30T10:00:00Z');
    assert.equal(holdLeft('2026-11-30T10:10:00Z', now), 600);
    assert.equal(holdLeft('2026-11-30T10:00:00.900Z', now), 0);
    assert.equal(holdLeft('2026-11-30T09:59:00Z', now), 0);
    assert.equal(holdLeft(null, now), 0);
    assert.equal(holdLeft('not a date', now), 0);
});

test('the time left reads as minutes and seconds', () => {
    assert.equal(formatHoldLeft(600), '10:00');
    assert.equal(formatHoldLeft(59), '0:59');
    assert.equal(formatHoldLeft(61), '1:01');
    assert.equal(formatHoldLeft(-5), '0:00');
});

test('the client hold matches the server constant', async () => {
    const { readFile } = await import('node:fs/promises');
    const php = await readFile(new URL('../../app/Models/TicketPurchase.php', import.meta.url), 'utf8');
    assert.equal(Number(php.match(/HOLD_MINUTES = (\d+);/)[1]), HOLD_MINUTES);
});
