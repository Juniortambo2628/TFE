#!/usr/bin/env node
/**
 * Bootstrap's utilities and the OKJT kit share class names (`p-5`, `m-0`,
 * `border`, `text-body`, …). Bootstrap's are !important, so on the pages the
 * kit draws they won: the kit's 1.25rem padding came out as 3rem, its borders lost their
 * colour and its search window its place. This makes Bootstrap's rule for each
 * shared name skip the parts of the page the kit draws (AREAS); TFE's own
 * markup keeps Bootstrap's.
 *
 *   node scripts/scope-bootstrap.mjs          rewrite the stylesheets
 *   node scripts/scope-bootstrap.mjs --check  fail if they need rewriting
 *
 * Run it after updating the kit (tests/JS/scopeBootstrap.test.mjs checks).
 * It goes away with Bootstrap, once every page is on the kit's page parts.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Both dashboard sheets: the grid file repeats the spacing utilities.
const FILES = ['bootstrap-utilities', 'bootstrap-grid'].map((f) => `public/new-landing-template/assets/css/${f}.css`);
const KIT = ['node_modules/@okjt/ui/dist', 'node_modules/@okjt/dashboard/dist', 'node_modules/@okjt/site/dist'];

/** What the kit draws: dashboard, public and sign-in pages on its layouts, its frame, and what it puts on <body>. */
const AREAS = [
    '.tfe-kit-page',
    '.okjt-site',
    '.auth-page',
    '.admin-sidebar',
    '#header',
    "[aria-label='Tools for this page']",
    '.okjt-dialog',
    '.okjt-search',
];
const GUARD = `:not(:where(${AREAS.flatMap((a) => [a, `${a} *`]).join(', ')}))`;

// Whatever AREAS was when the file was last written.
const OLD_GUARD = /:not\(:where\(\.tfe-kit-page[^{]*\)\)(?= \{)/g;

const kitWords = new Set();
for (const dir of KIT) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
        for (const word of readFileSync(`${dir}/${file}`, 'utf8').split(/[\s"'`]+/)) kitWords.add(word);
    }
}

const shared = new Set();
let stale = false;
for (const file of FILES) {
    const before = readFileSync(file, 'utf8');
    // Only a rule for one plain class, at any width.
    const after = before.replace(OLD_GUARD, '').replace(/^(\s*)\.([a-z][a-z0-9-]*) \{/gm, (rule, indent, name) => {
        if (!kitWords.has(name)) return rule;
        shared.add(name);
        return `${indent}.${name}${GUARD} {`;
    });
    if (after === before) continue;
    stale = true;
    if (!process.argv.includes('--check')) writeFileSync(file, after);
}

if (process.argv.includes('--check') && stale) {
    console.error('Bootstrap is out of step with the kit: run node scripts/scope-bootstrap.mjs');
    process.exit(1);
}
console.log(`${shared.size} names shared with the kit`);
