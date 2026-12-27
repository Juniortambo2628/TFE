import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// The site ships Font Awesome 6.0.0. A name from a later version (6.1's
// fa-people-group, fa-ranking-star) draws a blank square and says nothing.

const root = new URL('../../', import.meta.url);
const css = readFileSync(new URL('public/assets/libs/font-awesome.min.css', root), 'utf8');
const known = new Set([...css.matchAll(/\.(fa-[a-z0-9-]+):+before/g)].map((m) => m[1]));
// Not icons: sizes, styles, animations.
const HELPERS = /^fa-(solid|regular|brands|light|spin|spin-pulse|pulse|beat|fade|bounce|flip.*|rotate-.*|fw|ul|li|border|inverse|stack.*|pull-.*|xs|sm|lg|xl|2xs|2xl|\d+x|v4compat|style-family|font-.*|sr-only)$/;

function files(dir) {
    return readdirSync(new URL(dir, root), { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && /\.(jsx?|php)$/.test(e.name))
        .map((e) => `${e.parentPath}/${e.name}`);
}

test('every icon named in the code is in the icon font', () => {
    const missing = [];
    for (const file of ['resources/js', 'app', 'config', 'database/seeders'].flatMap(files)) {
        const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*/g, '');
        for (const [, name] of code.matchAll(/(?<![\w-])(fa-[a-z0-9]+(?:-[a-z0-9]+)*)(?![\w-])/g)) {
            if (!known.has(name) && !HELPERS.test(name)) missing.push(`${name} in ${file.split('/TFE/').pop()}`);
        }
    }
    assert.deepEqual([...new Set(missing)], []);
});
