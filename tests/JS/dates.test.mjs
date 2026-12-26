import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

process.env.TZ = 'America/New_York';
const { formatDate, formatDay } = await import('../../resources/js/lib/utils.js');

test('a calendar date is the same day in every time zone', () => {
    // How Laravel sends a `date` column. In New York that instant is 18 June.
    assert.equal(formatDay('2027-06-19T00:00:00.000000Z'), 'Jun 19, 2027');
    assert.equal(formatDay('2027-06-19'), 'Jun 19, 2027');
    assert.equal(formatDay('2027-06-19', { weekday: 'long', month: 'long' }), 'Saturday, June 19, 2027');
    assert.equal(formatDay('2027-06-19', { year: undefined }), 'Jun 19');
    assert.equal(formatDay('2027-06-19', { day: undefined }), 'Jun 2027');
});

test('a timestamp is read in the viewer\'s time zone', () => {
    assert.equal(formatDate('2027-06-19T02:30:00Z'), 'Jun 18, 2027');
});

test('a missing or broken date is an empty string, never "Invalid Date"', () => {
    for (const value of [null, undefined, '', 'soon', '2027-13-45']) {
        assert.equal(formatDay(value), '');
        assert.equal(formatDate(value), '');
    }
});

function files(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.jsx?$/.test(name) ? [path] : [];
    });
}

const code = files('resources/js').map((path) => [
    path,
    readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'),
]);

test('dates and numbers go through lib/utils, not the browser\'s own locale', () => {
    const found = code.filter(([, js]) => /\.toLocale(Date|Time)?String\(/.test(js)).map(([path]) => path);
    assert.deepEqual(found, [], 'use formatDate / formatDay / formatDateTime / formatNumber');
});

test('nothing asks through a browser pop-up', () => {
    const found = code.filter(([, js]) => /(^|[^.\w])(window\.)?(confirm|alert|prompt)\(/m.test(js)).map(([path]) => path);
    assert.deepEqual(found, [], 'use ConfirmationDialog, or undo for something reversible');
});
