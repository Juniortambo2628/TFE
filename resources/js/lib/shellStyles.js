// Which of the two stylesheet sets a page needs (Dec 2026).
//
// The public pages use the landing template's styles.css; dashboards use only
// Bootstrap's utilities + grid. app.blade.php picks a set for the FIRST page,
// but an Inertia visit never reloads the document, so signing in carried the
// landing styles onto the dashboard (and signing out carried the dashboard's
// onto the landing page) until a refresh. The blade now puts both sets in
// <head>, in their place in the cascade, and gives the unused one a data-href
// so it is not downloaded; these two functions switch between them.

/** Page folders that are dashboards. Mirrors app.blade.php (ShellStylesTest). */
export const DASHBOARD_FOLDERS = ['Fan', 'Admin', 'Partner', 'Institution'];

/**
 * Public pages on the OKJT site kit (Layouts/SiteFrame). They take the
 * dashboards' set too: the landing template restyles headings, links and
 * sections, which the kit draws itself. Mirrors app.blade.php.
 */
export const SITE_KIT_PAGES = ['Home', 'Walkthrough', 'Sections/About', 'Sections/Features', 'Sections/Services', 'Sections/News', 'Sections/Contact', 'PartnersIndex', 'PartnerHub', 'Tournaments/Show', 'Listings/Show', 'Learn/Index', 'Learn/Show', 'Community/Tribes', 'Community/TribeShow', 'Auth/Login', 'Auth/Register', 'Auth/RegisterInstitution', 'Auth/CompleteProfile', 'Auth/ForgotPassword', 'Auth/ResetPassword', 'Auth/VerifyEmail', 'Auth/ConfirmPassword', 'Auth/TwoFactorChallenge'];

export function shellFor(component) {
    const name = String(component || '');
    return DASHBOARD_FOLDERS.includes(name.split('/')[0]) || SITE_KIT_PAGES.includes(name) ? 'dashboard' : 'public';
}

function loaded(link) {
    if (link.sheet) return Promise.resolve();
    return new Promise((done) => {
        link.addEventListener('load', done, { once: true });
        link.addEventListener('error', done, { once: true });
        // A stylesheet that hangs must not hold the page back for good.
        setTimeout(done, 4000);
    });
}

/** Before the new page is drawn: have its styles ready, leave the old ones on. */
export function addShellStyles(component, doc = document) {
    const nodes = [...doc.querySelectorAll(`[data-shell="${shellFor(component)}"]`)];
    return Promise.all(nodes.map((node) => {
        node.removeAttribute('media');
        if (node.dataset.href) {
            node.href = node.dataset.href;
            delete node.dataset.href;
        }
        return node.tagName === 'LINK' ? loaded(node) : null;
    }));
}

/** Once it is drawn: switch the other set off. */
export function dropOtherShellStyles(component, doc = document) {
    const keep = shellFor(component);
    doc.querySelectorAll('[data-shell]').forEach((node) => {
        if (node.dataset.shell !== keep) node.setAttribute('media', 'not all');
    });
}
