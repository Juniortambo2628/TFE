import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Bootstrap is gone (Dec 2026). Its class names do nothing now, or mean
// something else: Tailwind's `w-100` is 25rem wide.
const NAMES = /(?<![\w-])(d-(?:none|flex|block|grid|inline|inline-flex|inline-block)|flex-(?:column|fill|grow-1)|align-items-\w+|justify-content-\w+|[wh]-100|fw-\w+|rounded-pill|text-white-50|text-(?:danger|success|warning|info)|bg-(?:danger|success|warning)|text-decoration-(?:none|line-through|underline)|visually-hidden|col-(?:sm|md|lg|xl)-\d+)(?![\w-])/;

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (
    e.isDirectory() ? files(join(dir, e.name)) : /\.(jsx?|css)$/.test(e.name) ? [join(dir, e.name)] : []));

test('nothing uses a Bootstrap class', () => {
    const found = files('resources').flatMap((file) => readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
        .split('\n')
        .flatMap((line, i) => (file.endsWith('.css') ? /^\s*\.[^{]*[{,]/ : /["'`]/).test(line) && NAMES.test(line)
            ? [`${file}:${i + 1} ${line.match(NAMES)[1]}`] : []));
    assert.deepEqual(found, []);
});
