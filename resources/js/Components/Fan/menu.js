/**
 * The fan's menu, grouped by what they are doing (Sprint 66): planning and
 * booking first. FAN_MENU is the ONE list; the kit shell (Layouts/FanKitShell)
 * reads it, and the phone tab bar picks from it. An institution on the shared
 * planning pages keeps its own menu (Layouts/FanShell).
 */
export const FAN_MENU = [
    { label: 'Home', icon: 'fas fa-home', route: 'fan.dashboard', path: '/fan/dashboard' },

    { heading: 'Plan & book' },
    { label: 'Plan a Trip', icon: 'fas fa-calculator', route: 'fan.budget-calculator', path: '/fan/budget-calculator' },
    { label: 'My Itineraries', icon: 'fas fa-map-marked-alt', route: 'fan.itineraries', path: '/fan/itineraries' },
    { label: 'Match Schedule', icon: 'fas fa-calendar-check', route: 'fan.match-schedule', path: '/fan/match-schedule' },
    { label: 'Tickets', icon: 'fas fa-ticket-alt', route: 'fan.tickets.index', path: '/fan/tickets' },
    { label: 'Financing', icon: 'fas fa-hand-holding-usd', route: 'fan.loan-applications', path: '/fan/loan-applications' },

    { heading: 'My trip' },
    { label: 'Journey', icon: 'fas fa-suitcase-rolling', route: 'fan.journey', path: '/fan/journey' },
    { label: 'Messages', icon: 'fas fa-comments', route: 'fan.communication', path: '/fan/communication' },
    { label: 'Virtual Card', icon: 'fas fa-credit-card', route: 'fan.virtual-card', path: '/fan/virtual-card' },

    { heading: 'Community' },
    { label: 'Stories', icon: 'fas fa-circle', route: 'fan.stories', path: '/fan/stories' },
    { label: 'Events', icon: 'fas fa-calendar-alt', route: 'fan.events', path: '/fan/events' },
    { label: 'Social', icon: 'fas fa-users', route: 'fan.feed', path: '/fan/feed' },
    { label: 'Tribes', icon: 'fas fa-layer-group', route: 'fan.tribes', path: '/fan/tribes' },
    { label: 'Store', icon: 'fas fa-tshirt', route: 'fan.store', path: '/fan/store' },
    { label: 'Predict', icon: 'fas fa-futbol', route: 'fan.predict-win', path: '/fan/predict-win' },

    { heading: 'Account' },
    { label: 'Profile', icon: 'fas fa-user', route: 'fan.profile', path: '/fan/profile' },
    { label: 'Security', icon: 'fas fa-shield-alt', route: 'fan.security', path: '/fan/security' },
    { label: 'Contact Support', icon: 'fas fa-headset', route: 'fan.contact', path: '/fan/contact' },
];

export const FAN_TABS = [
    'fan.dashboard',
    { route: 'fan.budget-calculator', primary: true, label: 'Plan' },
    { route: 'fan.itineraries', label: 'Trips' },
    'fan.tickets.index',
];
