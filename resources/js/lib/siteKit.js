// Pure helpers for the public pages on the OKJT site kit (Layouts/SiteFrame).
// JSX-free so `node --test` loads them (tests/JS/siteKit.test.mjs).
import { parseAction } from './landingV2.js';

/** The trip planner as an address: SiteFrame opens the dialog in place, and a new tab opens it on the home page. */
export const PLANNER_PATH = '/?plan=1';

/** The planner started on one stadium's matches, or on one tournament. */
export function plannerPath({ venue, tournament } = {}) {
    const extra = Object.entries({ venue, tournament }).filter(([, v]) => v).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`);
    return PLANNER_PATH + extra.join('');
}

/** What to start the planner with, from such an address (openTripPlanner's detail). */
export function plannerDetail(href) {
    const query = new URL(href).searchParams;
    const venue = query.get('venue');
    const tournamentId = query.get('tournament');
    return { ...(venue && { venue }), ...(tournamentId && { tournamentId }) };
}

/** "48h" → 48 counting up, then "h"; words stay as they are. */
export function toStat({ value, label }) {
    const [, number, suffix] = String(value).match(/^(\d+)(\D*)$/) || [];
    return number ? { value: Number(number), suffix, label } : { value, label };
}

/** The kit's buttons are links, so a config action (lib/landingV2.parseAction) becomes a path. */
export function actionPath(action, routePath) {
    const a = parseAction(action);
    if (a.kind === 'link') return a.target;
    if (a.kind === 'route') return routePath(a.target);
    if (a.kind === 'section') return `#${a.target}`;
    return PLANNER_PATH;
}

/** Whether a link means "open the planner here". */
export function isPlannerLink(href, origin) {
    try {
        const url = new URL(href, origin);
        return url.origin === origin && url.searchParams.get('plan') === '1';
    } catch {
        return false;
    }
}

/** A plain left click; anything else (a new tab, a middle click) is the browser's. */
export function isPlainClick(e) {
    return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}
