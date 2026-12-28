import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PLANNER_PATH, actionPath, isPlannerLink, plannerDetail, plannerPath, toStat } from '../../resources/js/lib/siteKit.js';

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

// Dashboards have their own check (dashboardPages.test.mjs); the simulated bank
// is meant to look like somewhere else.
const OFF_THE_SITE = ['Fan', 'Admin', 'Partner', 'Institution', 'SandboxBank'];

test('every public page is drawn by one of the kit’s frames', () => {
    const pages = readdirSync('resources/js/Pages', { recursive: true })
        .filter((file) => file.endsWith('.jsx') && !OFF_THE_SITE.includes(file.split('/')[0]));
    assert.ok(pages.length > 20);
    for (const file of pages) {
        assert.match(readFileSync(`resources/js/Pages/${file}`, 'utf8'), /@\/Layouts\/(SiteFrame|PublicPage|AuthLayout)'/, file);
    }
});
