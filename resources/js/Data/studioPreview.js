// Words of the two "studio" previews (Pages/Preview), laid out as Mkreativity's
// landing pages. Everything said here is what the platform does today. If this
// direction is chosen, the words move to config/landing_v2.php, where the CMS
// can edit them.
const photo = (name) => `/assets/img/public/${name}.webp`;

export const WHO = {
    fans: { who: 'In the stands', kinds: ['Matches', 'Flights', 'Stays', 'Tickets', 'Tribes'] },
    partners: { who: 'Behind every trip', kinds: ['Travel agents', 'Hotels', 'Airlines', 'Ticketing', 'Finance'] },
    schools: { who: 'Travelling as a group', kinds: ['Schools', 'Universities', 'Academies', 'Community groups'] },
};

export const HOME_PAIRS = {
    eyebrow: 'Before you start',
    lead: 'The questions fans ask before a tournament, answered before you sign up.',
    cards: [
        { title: 'Do I need an account?', accent: 'Not to see a price.', tag: 'Planning', image: photo('card-about-estimate'), note: 'Pick matches and price the whole trip without signing in. Your estimate comes with you if you decide to save or book it.' },
        { title: 'Who can I trust?', accent: 'Look for the verified mark.', tag: 'Partners', image: photo('card-about-verified'), note: 'Each partner has its own page on TFE, and the ones TFE has verified are marked wherever you meet them.' },
        { title: 'Can I spread the cost?', accent: 'Ask a finance partner.', tag: 'Paying', image: photo('card-about-savings'), note: 'Request financing for a trip you have saved. The finance partner decides, and you follow it on your Financing page.' },
        { title: 'Can our school go?', accent: 'As one group.', tag: 'Schools', image: photo('card-contact-school'), note: 'Register as an institution and declare the party once: how many adults, how many under-18s. TFE holds no pupil details.' },
    ],
};

export const HOME_DECK = { eyebrow: 'Inside TFE', line: 'Your matches · your seats · your stay · your tribe ·' };

export const HOME_RAIL = {
    eyebrow: 'From start to finish',
    title: 'How a trip comes together.',
    images: ['card-contact-pricing', 'card-feature-currencies', 'card-services-partners', 'card-feature-mpesa', 'card-feature-tribes'].map(photo),
    when: ['No account needed', 'No account needed', 'When you are ready', 'When you book', 'Before, during and after'],
};

export const FANS_PAIRS = {
    eyebrow: 'Your side of the trip',
    lead: 'What you want to know before you travel, and where TFE answers it.',
    cards: [
        { title: 'What will it cost?', accent: 'Priced before you sign up.', tag: 'Budget', image: photo('card-feature-currencies'), note: 'Flights, stay, tickets and extras in one estimate, in any of seven currencies.' },
        { title: 'Where will I sit?', accent: 'Pick it on the map.', tag: 'Seats', image: photo('card-feature-seatmap'), note: 'A 3D map of the stadium shows each tier and its price. Availability shows only where real seats are on sale.' },
        { title: 'How do I pay?', accent: 'Card or M-Pesa.', tag: 'Payment', image: photo('card-feature-mpesa'), note: 'Where online payment is switched on for your booking. Otherwise your travel partner arranges it with you, and your place is held for 48 hours.' },
        { title: 'Who else is going?', accent: 'Find your tribe.', tag: 'Community', image: photo('card-feature-tribes'), note: 'Join fans travelling to the same matches. Some tribes are open to anyone, some ask you to request a place.' },
    ],
};

export const FANS_RAIL_IMAGES = ['card-contact-pricing', 'card-about-estimate', 'card-contact-partner', 'card-partners-tickets', 'card-partners-money', 'card-services-fans'].map(photo);
