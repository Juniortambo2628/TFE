// Pure helpers for the public pages on the OKJT site kit (Layouts/SiteFrame).
// JSX-free so `node --test` loads them (tests/JS/siteKit.test.mjs).
import { parseAction } from './landingV2.js';

/** The trip planner as an address: SiteFrame opens the dialog in place, and a new tab opens it on the home page. */
export const PLANNER_PATH = '/?plan=1';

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

/** config chapters → the kit's JourneyChapter. On a phone, the phone's own screen when there is one. */
export function toChapter(chapter, index, { narrow = false, host = '' } = {}) {
    const phone = narrow && Boolean(chapter.phone);
    return {
        id: `step-${index + 1}`,
        title: chapter.title,
        when: chapter.when,
        intro: chapter.text,
        steps: (chapter.points || []).map((title) => ({ title })),
        details: [],
        media: {
            src: phone ? chapter.phone : chapter.image,
            phone,
            alt: `${chapter.title}: the screen on a ${phone ? 'phone' : 'laptop'}`,
            url: host,
        },
    };
}
