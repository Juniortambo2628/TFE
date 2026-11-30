import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paidLine } from '../../resources/js/lib/utils.js';

test('counts payments made through TFE, singular and plural', () => {
    assert.equal(paidLine(1, 300), '1 payment');
    assert.equal(paidLine(3, 900), '3 payments');
});

test('a paid total with no TFE payment says it went to the partner', () => {
    // The seeded "$7,300 · 0 payments" contradiction.
    assert.equal(paidLine(0, 7300), 'Paid to the partner');
});

test('nothing paid says so', () => {
    assert.equal(paidLine(0, 0), 'Nothing paid yet');
    assert.equal(paidLine(undefined, null), 'Nothing paid yet');
});
