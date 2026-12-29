import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ADMIN_MODULES, HISTORY_MODULES, permissionsFor } from '../../resources/js/lib/adminTeam.js';

test('the pages with a history are pages of the admin, the same on both sides', () => {
    const counted = JSON.parse(execFileSync('php', ['-r', 'require "vendor/autoload.php"; echo json_encode((require "config/okjt.php")["collaboration"]["badge_modules"]);']));
    const keys = ADMIN_MODULES.map((m) => m.key);
    assert.deepEqual(HISTORY_MODULES, counted);
    assert.deepEqual(counted.filter((key) => !keys.includes(key)), []);
    assert.equal(new Set(keys).size, keys.length);
});

test('a viewer changes nothing and only an owner decides who has access', () => {
    assert.deepEqual(permissionsFor('viewer'), { role: 'viewer', isOwner: false, canEdit: false });
    assert.deepEqual(permissionsFor('editor'), { role: 'editor', isOwner: false, canEdit: true });
    assert.deepEqual(permissionsFor('owner'), { role: 'owner', isOwner: true, canEdit: true });
    assert.equal(permissionsFor(undefined).canEdit, false);
});
