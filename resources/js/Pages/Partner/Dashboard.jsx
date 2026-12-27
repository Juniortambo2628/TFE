import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, QuickActionTiles, RecordList } from '@/Components/Common/DashboardBlocks';
import MinorsBadge from '@/Components/Common/MinorsBadge';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import { REQUEST_TONE } from '@/Components/Partner/requestTone';
import { useTournament } from '@/Context/TournamentContext';
import { formatMoney, formatNumber, moneyList, statusLabel } from '@/lib/utils';

const path = (name, param) => route(name, param, false);

/** What each kind of partner's dashboard says; the figures and queue come from the server. */
const COPY = {
    travel: {
        subtitle: (t) => `Fans planning their ${t} trip around your listings.`,
        list: 'Latest requests',
        all: 'partner.requests',
        empty: 'Requests from fans who pick one of your listings appear here.',
        unlisted: ['Publish a listing', 'partner.listings.index', 'Fans reach you by picking one of your listings. Publish one to start.'],
    },
    finance: {
        subtitle: () => 'Financing requests fans sent to your desk.',
        list: 'Latest applications',
        all: 'partner.requests',
        empty: 'Applications sent to your desk appear here.',
    },
    ticketing: {
        subtitle: (t) => `Seats sold and what is still on sale for ${t}.`,
        list: 'Latest sales',
        all: 'partner.tickets.sales',
        empty: 'Ticket orders from fans appear here.',
        unlisted: ['Open tickets', 'partner.tickets.index', 'List a match and fans can buy seats from you.'],
    },
};

/** The same pages as the partner's own menu (Components/Partner/menu): a ticketing partner sells seats. */
const ACTIONS = {
    listings: [
        ['partner.listings.index', 'fa-tags', 'Publish', 'Put an offer live'],
        ['partner.requests', 'fa-inbox', 'Convert', 'Quote and approve'],
        ['partner.analytics', 'fa-chart-line', 'Measure', 'See how you are doing'],
        ['partner.profile', 'fa-store', 'Your page', 'What fans see of you'],
    ],
    ticketing: [
        ['partner.tickets.index', 'fa-ticket-alt', 'Tickets', 'Matches on sale'],
        ['partner.pricing.index', 'fa-tags', 'Pricing', 'Set seat prices'],
        ['partner.hospitality.index', 'fa-glass-cheers', 'Hospitality', 'Boxes sold whole'],
        ['partner.tickets.sales', 'fa-cash-register', 'Sales', 'Orders and payments'],
    ],
};

function figuresFor(variant, stats) {
    if (variant === 'ticketing') {
        return [
            { label: 'Seats sold', value: formatNumber(stats.seats_sold || 0) },
            { label: 'Orders', value: formatNumber(stats.orders || 0) },
            { label: 'Matches on sale', value: formatNumber(stats.listings || 0) },
            { label: 'Sold of capacity', value: `${stats.sellthrough || 0}%` },
            { label: 'Paid', value: formatMoney(stats.total_revenue || 0) },
        ];
    }
    return [
        { label: 'Waiting for you', value: formatNumber(stats.pending || 0) },
        { label: 'Approved', value: formatNumber(stats.approved || 0) },
        variant === 'travel' && { label: 'Changed quotes', value: formatNumber(stats.modified || 0) },
        { label: variant === 'finance' ? 'Lent' : 'Approved quotes', value: moneyList(stats.revenue_by_currency) },
    ];
}

function rowFor(r, variant) {
    const amount = formatMoney(r.partner_cost || r.total_cost, r.currency);
    const pill = <Pill tone={REQUEST_TONE[r.status]}>{statusLabel(r.status)}</Pill>;
    if (variant === 'ticketing') {
        // An order has no page of its own on this side, so no link.
        return { id: r.id, icon: 'fa-ticket-alt', title: r.match_label, text: `${r.reference_id} · ${r.quantity} ${r.quantity === 1 ? 'seat' : 'seats'} · ${amount}`, end: pill };
    }
    if (variant === 'finance') {
        return { id: r.id, href: path('partner.loans.show', r.id), icon: 'fa-hand-holding-usd', title: r.applicant_name || 'Applicant', text: `${r.reference_id} · ${amount}`, end: pill };
    }
    return {
        id: r.id,
        href: path('partner.requests.show', r.id),
        icon: 'fa-suitcase',
        title: r.name || r.reference_id,
        text: `${r.fan?.name || 'A fan'} · ${amount}`,
        end: <span className="dash-stack dash-stack--end">{pill}<MinorsBadge group={r.school_group} compact /></span>,
    };
}

/** A partner's front page: their figures, their latest business and the pages they use most. */
export default function Dashboard({ requests = [], stats = {}, variant = 'travel', hasListings = true }) {
    const { auth } = usePage().props;
    const { tournament } = useTournament();
    const copy = COPY[variant];
    const [unlistedLabel, unlistedRoute, unlistedText] = copy.unlisted || [];
    const recent = requests.slice(0, 8);

    return (
        <PartnerLayout title="Dashboard">
            <DashboardPage
                hero={{
                    title: `Welcome, ${auth.user.name.split(' ')[0]}!`,
                    subtitle: copy.subtitle(tournament?.short_name || tournament?.name || 'the tournament'),
                    breadcrumbs: [{ label: 'Dashboard' }],
                }}
                summary={<Figures items={figuresFor(variant, stats)} />}
                toolbar={{ actions: [
                    { id: 'all', label: variant === 'ticketing' ? 'All sales' : 'All requests', icon: 'fa-list', variant: 'primary', href: path(copy.all) },
                    { id: 'messages', label: 'Messages', icon: 'fa-envelope', href: path('partner.messages') },
                ] }}
                card={{ title: 'At a glance' }}
            >
                <DashboardSection title="Quick actions">
                    <QuickActionTiles actions={ACTIONS[variant === 'ticketing' ? 'ticketing' : 'listings'].map(([name, icon, label, description]) => ({ href: path(name), icon, label, description }))} />
                </DashboardSection>
                <div className="dash-group">
                    <DashboardSection title={copy.list} href={route(copy.all)} actionLabel="See all">
                        {recent.length > 0 || hasListings || !copy.unlisted ? (
                            <RecordList rows={recent.map((r) => rowFor(r, variant))} empty={copy.empty} />
                        ) : (
                            <EmptyRecords icon="fa-tags" title={unlistedLabel} body={unlistedText}>
                                <Link href={route(unlistedRoute)} className="tfe-btn tfe-btn--filled">{unlistedLabel}</Link>
                            </EmptyRecords>
                        )}
                    </DashboardSection>
                </div>
            </DashboardPage>
        </PartnerLayout>
    );
}
