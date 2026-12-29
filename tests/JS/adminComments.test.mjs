import test from 'node:test';
import assert from 'node:assert/strict';
import { askedComments, countAll, withoutAsk, withoutHidden } from '../../resources/js/lib/adminComments.js';

test('the address says whose comments to open, and can forget it', () => {
    assert.equal(askedComments('/admin/news?comments=5'), '5');
    assert.equal(askedComments('/admin/news?search=a'), null);
    assert.equal(withoutAsk('https://tfe.test/admin/news?search=a&comments=5#x'), '/admin/news?search=a#x');
});

test('a comment being deleted takes its replies along', () => {
    const list = [{ id: 1, replies: [{ id: 2 }, { id: 3 }] }, { id: 4, replies: [] }];
    assert.equal(countAll(list), 4);
    assert.equal(countAll(withoutHidden(list, new Set([1]))), 1);
    assert.equal(countAll(withoutHidden(list, new Set([3]))), 3);
});
