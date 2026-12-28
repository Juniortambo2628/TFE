import test from 'node:test';
import assert from 'node:assert/strict';
import { fitColumns } from '../../resources/js/lib/fitColumns.js';

const columns = [
    { id: 'name', primary: true },
    { id: 'size', width: '12rem' },
    { id: 'cost', width: '8rem' },
    { id: 'status', width: '10rem', phone: true },
    { id: 'date', width: '8rem' },
];
const ids = (width) => fitColumns(columns, width).map((c) => c.id);

test('a wide card, or one not measured yet, shows every column', () => {
    assert.deepEqual(ids(null), columns.map((c) => c.id));
    assert.deepEqual(ids(60), columns.map((c) => c.id));
});

test('the last columns go first, and the name keeps its room', () => {
    assert.deepEqual(ids(45), ['name', 'size', 'cost', 'status']);
    assert.deepEqual(ids(38), ['name', 'size', 'status']);
});

test('the name and the phone columns always stay', () => {
    assert.deepEqual(ids(15), ['name', 'status']);
});
