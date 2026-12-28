import test from 'node:test';
import assert from 'node:assert/strict';
import { installSessionExpired } from '../../resources/js/lib/sessionExpired.js';

const send = (status, hasToaster) => {
    let handler;
    const seen = { told: 0, stopped: 0 };
    installSessionExpired({ on: (name, fn) => { assert.equal(name, 'httpException'); handler = fn; } }, { hasToaster: () => hasToaster, notify: () => { seen.told += 1; } });
    handler({ detail: { response: { status } }, preventDefault: () => { seen.stopped += 1; } });
    return seen;
};

test('an expired session is a toast instead of the raw error page', () => {
    assert.deepEqual(send(419, true), { told: 1, stopped: 1 });
});

test('without a toaster, or for another error, Inertia answers itself', () => {
    assert.deepEqual(send(419, false), { told: 0, stopped: 0 });
    assert.deepEqual(send(500, true), { told: 0, stopped: 0 });
});
