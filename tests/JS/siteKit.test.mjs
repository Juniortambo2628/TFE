import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLANNER_PATH, actionPath, isPlannerLink, plannerDetail, plannerPath, toStat } from '../../resources/js/lib/siteKit.js';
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

test('a planner address says which stadium or tournament to start on', () => {
    const href = `${ORIGIN}${plannerPath({ venue: 'Moi & Sons, Kasarani', tournament: 'afcon_2027' })}`;
    assert.equal(isPlannerLink(href, ORIGIN), true);
    assert.deepEqual(plannerDetail(href), { venue: 'Moi & Sons, Kasarani', tournamentId: 'afcon_2027' });
    assert.equal(plannerPath(), PLANNER_PATH);
    assert.deepEqual(plannerDetail(ORIGIN + PLANNER_PATH), {});
});

test('a number counts up and keeps its unit; words stay as they are', () => {
    assert.deepEqual(toStat({ value: '48h', label: 'x' }), { value: 48, suffix: 'h', label: 'x' });
    assert.deepEqual(toStat({ value: 'Free', label: 'x' }), { value: 'Free', label: 'x' });
});

test('a page on the site kit is drawn by the kit’s frames and keeps the landing styles off', () => {
    assert.ok(SITE_KIT_PAGES.length > 0);
    for (const name of SITE_KIT_PAGES) {
        assert.equal(shellFor(name), 'dashboard');
        assert.match(readFileSync(`resources/js/Pages/${name}.jsx`, 'utf8'), /@\/Layouts\/(SiteFrame|PublicPage|AuthLayout)'/, name);
    }
});
