import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLANNER_PATH, actionPath, isPlannerLink, toChapter } from '../../resources/js/lib/siteKit.js';
import { SITE_KIT_PAGES, shellFor } from '../../resources/js/lib/shellStyles.js';

const ORIGIN = 'https://tfe.test';

test('a config action becomes a path the kit can link to', () => {
    const route = (name) => `/named/${name}`;
    assert.equal(actionPath('link:/partners', route), '/partners');
    assert.equal(actionPath('route:register', route), '/named/register');
    assert.equal(actionPath('section:step-1', route), '#step-1');
    assert.equal(actionPath('planner', route), PLANNER_PATH);
    assert.equal(actionPath('link://evil.example', route), PLANNER_PATH);
});

test('only this site’s planner address opens the planner', () => {
    assert.equal(isPlannerLink(`${ORIGIN}${PLANNER_PATH}`, ORIGIN), true);
    assert.equal(isPlannerLink(`${ORIGIN}/?planner=1`, ORIGIN), false);
    assert.equal(isPlannerLink('https://other.test/?plan=1', ORIGIN), false);
});

test('a chapter shows the phone’s own screen on a phone, when there is one', () => {
    const c = { title: 'T', when: 'W', text: 'X', points: ['a'], image: '/d.webp', phone: '/p.webp' };
    assert.equal(toChapter(c, 0).media.src, '/d.webp');
    assert.equal(toChapter(c, 0, { narrow: true }).media.src, '/p.webp');
    assert.equal(toChapter({ ...c, phone: null }, 0, { narrow: true }).media.src, '/d.webp');
    assert.deepEqual(toChapter(c, 0).steps, [{ title: 'a' }]);
});

test('a page on the site kit is drawn by SiteFrame and keeps the landing styles off', () => {
    assert.ok(SITE_KIT_PAGES.length > 0);
    for (const name of SITE_KIT_PAGES) {
        assert.equal(shellFor(name), 'dashboard');
        assert.match(readFileSync(`resources/js/Pages/${name}.jsx`, 'utf8'), /@\/Layouts\/SiteFrame/, name);
    }
});
