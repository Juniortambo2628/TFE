import test from 'node:test';
import { execFileSync } from 'node:child_process';

// Bootstrap's !important utilities must not reach the parts the kit draws
// (scripts/scope-bootstrap.mjs). A kit update can bring a new shared name.
test('Bootstrap stands down for every class name it shares with the kit', () => {
    execFileSync('node', ['scripts/scope-bootstrap.mjs', '--check'], { stdio: 'pipe' });
});
