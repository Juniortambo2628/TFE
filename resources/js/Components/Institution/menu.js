/**
 * The institution's menu (Sprint 62). Its shell (Layouts/InstitutionKitShell)
 * follows the ACCOUNT, so a school keeps this menu on the shared planning
 * pages too, which live on fan routes: it never finds Store, Predict and
 * Tribes halfway through planning a school trip.
 */
export const INSTITUTION_MENU = [
    { label: 'Group Dashboard', icon: 'fas fa-school', route: 'institution.dashboard', path: '/institution/dashboard' },
    { label: 'Plan a Trip', icon: 'fas fa-calculator', route: 'fan.budget-calculator', path: '/fan/budget-calculator' },
    { label: 'Group Trips', icon: 'fas fa-route', route: 'fan.itineraries', path: '/fan/itineraries' },
    { label: 'Match Schedule', icon: 'fas fa-calendar-alt', route: 'fan.match-schedule', path: '/fan/match-schedule' },
    { label: 'Learning Hub', icon: 'fas fa-graduation-cap', route: 'learn.index', path: '/learn' },
    { label: 'Messages', icon: 'fas fa-envelope', route: 'fan.communication', path: '/fan/communication' },
    { label: 'Institution', icon: 'fas fa-building', route: 'institution.profile', path: '/institution/profile' },
    { label: 'Security', icon: 'fas fa-shield-alt', route: 'fan.security', path: '/fan/security' },
];

/** The institution's bottom tabs on phones (dashboard v2), picked from the menu above. */
export const INSTITUTION_TABS = [{ route: 'institution.dashboard', label: 'Home' }, { route: 'fan.budget-calculator', primary: true, label: 'Plan' }, 'fan.itineraries', 'fan.communication'];
