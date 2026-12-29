import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// An older commit must never be released over a newer one (29 Dec 2026).
const script = resolve('deploy/is-outdated.sh');

test('only a commit older than the live one is outdated', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tfe-order-'));
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' }).trim();
    const commit = (name) => { git('commit', '-q', '--allow-empty', '-m', name); return git('rev-parse', '--short=7', 'HEAD'); };
    const outdated = (head, live) => {
        git('checkout', '-q', '--detach', head);
        return spawnSync('bash', [script, live], { cwd: dir }).status === 0;
    };
    try {
        git('init', '-q');
        const older = commit('older');
        const newer = commit('newer');

        assert.equal(outdated(older, `releases/20261229044841-${newer}`), true);
        assert.equal(outdated(newer, `releases/20261229044841-${older}`), false);
        assert.equal(outdated(newer, `releases/20261229044841-${newer}`), false, 'the same commit may be released again');
        assert.equal(outdated(newer, ''), false, 'nothing live yet');
        assert.equal(outdated(newer, 'releases/20261229044841-fffffff'), false, 'a commit it does not know');
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('every step that changes the server waits for that check', () => {
    const steps = readFileSync('.github/workflows/deploy.yml', 'utf8').split('- name: ');
    for (const name of ['Upload release', 'Write .env', 'Activate release', 'Verify the deployed site']) {
        const step = steps.find((s) => s.startsWith(name));
        assert.match(step, /if: steps\.order\.outputs\.outdated != 'true'/, name);
    }
});
