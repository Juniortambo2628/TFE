import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// A dialog is white with dark words, like every dialog on the OKJT kit, while
// the pages stay dark (Dec 2026, from the owner). TFE's components follow
// through `--tfe-on`: white on a page, dark in a dialog (dialog.css). A white
// written by hand in a dialog's file is white on white.
const css = (name) => readFileSync(`resources/css/${name}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const walk = (dir) => readdirSync(dir).flatMap((n) => {
    const path = join(dir, n);
    return statSync(path).isDirectory() ? walk(path) : [path];
});

test('the dialog takes the kit look and turns the shared names dark', () => {
    assert.match(readFileSync('resources/js/Components/Common/TfeModal.jsx', 'utf8'), /`okjt-dialog tfe-modal /);
    assert.match(css('dialog.css'), /\.okjt-dialog\s*\{[^}]*--tfe-on: 29 22 13;/);
    // The kit's side panel is white on the dark dashboards too (kit 0.70).
    assert.match(css('dialog.css'), /\.okjt-contrast,\s*\.okjt-dialog\s*\{/);
    assert.match(css('design-tokens.css'), /--tfe-on: 255 255 255;/);
});

test('the shell draws no line between its header, body, columns and footer', () => {
    for (const [, selector, body] of css('primitives.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!/\.tfe-modal(__(rail|pane|pane-head|pane-body|foot))?\s*$/.test(selector)) continue;
        assert.doesNotMatch(body, /border(-(top|right|bottom|left))?:\s*[1-9]/, selector.trim());
    }
});

test('what a dialog can hold never writes a see-through white by hand', () => {
    const sheets = ['primitives.css', 'form-baseline.css', 'tickets.css', 'trip-planner.css', 'fan/share-modal.css', 'stadium-bowl.css'];
    for (const sheet of sheets) {
        for (const [line] of css(sheet).matchAll(/(?<![\w-])(color|background|background-color|border[\w-]*):[^;{}]*255[ ,]+255[ ,]+255[^;{}]*/g)) {
            assert.fail(`${sheet}: "${line.trim()}" — write rgb(var(--tfe-on) / n%)`);
        }
    }
});

test('what TFE puts in the white side panel never writes white words by hand', () => {
    for (const sheet of ['dashboard-v2.css', 'primitives.css']) {
        for (const [, selector, body] of css(sheet).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            // The avatar's initial sits on the accent, not on the panel.
            if (!/\.tfe-(dv2-panel|identity)__/.test(selector) || /__avatar/.test(selector)) continue;
            assert.doesNotMatch(body, /color:\s*(#fff|white|rgba?\(255)/, selector.trim());
        }
    }
});

test('components in a dialog do not use Tailwind greys', () => {
    const files = walk('resources/js/Components').filter((f) => f.endsWith('.jsx') && !f.endsWith('sonner.jsx'));
    for (const file of files) assert.doesNotMatch(readFileSync(file, 'utf8'), /text-(gray|zinc|slate|neutral)-\d/, file);
});
