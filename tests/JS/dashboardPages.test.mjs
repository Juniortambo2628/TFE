import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Every dashboard page is laid out by Components/Common/DashboardPage (Dec
// 2026), so that a kit update reaches all of them at once: the side panel, the
// one card that fits the window, the toolbar. A page that draws its own is
// what made the roles drift apart before. The layout itself is measured in
// tests/e2e/a11y.spec.js.
const ROOT = 'resources/js';
const pages = (dir) => readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? pages(join(dir, e.name)) : e.name.endsWith('.jsx') ? [join(dir, e.name)] : []));
const all = ['Admin', 'Partner', 'Institution', 'Fan'].flatMap((role) => pages(join(ROOT, 'Pages', role)));

const imports = (src) => [...src.matchAll(/from '@\/([^']+)'/g)].map((m) => join(ROOT, `${m[1]}.jsx`)).filter(existsSync);
const LAYOUT = join(ROOT, 'Components/Common/DashboardPage.jsx');

function reaches(file, depth = 3) {
    if (file === LAYOUT) return true;
    return depth > 0 && imports(readFileSync(file, 'utf8')).some((f) => reaches(f, depth - 1));
}

test('every dashboard page is laid out by DashboardPage', () => {
    assert.ok(all.length > 60, `only ${all.length} pages found`);
    assert.deepEqual(all.filter((f) => !reaches(f)), []);
});

test('no dashboard page takes the kit layout apart', () => {
    const own = all.filter((f) => /\b(AdminPageLayout|AdminPageHero|AdminSectionCard)\b|panel=\{(false|null)\}|card=\{(false|null)\}/.test(readFileSync(f, 'utf8')));
    assert.deepEqual(own, []);
});
