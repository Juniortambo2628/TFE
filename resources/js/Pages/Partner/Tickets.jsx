import React, { useState } from 'react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import CapacityBar from '@/Components/Common/CapacityBar';
import useUrlSearch from '@/hooks/useUrlSearch';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { assetPath } from '@/lib/assets';
import { formatKickoff, formatMoney, formatNumber } from '@/lib/utils';

const match = (t) => `${t.home_team} vs ${t.away_team}`;

/** A ticketing partner's matches: what is on sale and how much of it has gone. */
export default function PartnerTickets({ tickets = [], stats = {} }) {
    const [state, setState] = useState('all');
    const [search, setSearch] = useUrlSearch();
    const q = search.trim().toLowerCase();
    const inState = { all: () => true, on: (t) => t.is_active, paused: (t) => !t.is_active };
    const rows = tickets.filter((t) => inState[state](t) && (!q || `${match(t)} ${t.venue_name} ${t.venue_city}`.toLowerCase().includes(q)));
    const item = (id, label, icon) => ({ id, label, icon, count: tickets.filter(inState[id]).length });

    return (
        <PartnerLayout title="Tickets">
            <RecordsPage
                hero={{ title: 'Tickets', subtitle: 'Your matches on sale, and how much of each has gone.', breadcrumbs: [{ label: 'Tickets' }] }}
                label="Matches on sale"
                figures={[
                    { label: 'Seats sold on TFE', value: formatNumber(stats.seats_sold || 0) },
                    { label: 'Orders', value: formatNumber(stats.orders || 0) },
                    { label: 'Paid', value: formatMoney(stats.revenue || 0) },
                    { label: 'Sold of capacity', value: `${stats.sellthrough || 0}%` },
                ]}
                panel={{
                    id: 'tickets',
                    title: 'Matches',
                    icon: 'fa-ticket-alt',
                    subtitle: `${rows.length} shown`,
                    items: [item('all', 'All matches', 'fa-ticket-alt'), item('on', 'On sale', 'fa-circle-check'), item('paused', 'Paused', 'fa-circle-pause')],
                    activeId: state,
                    onChange: setState,
                }}
                search={{ value: search, onChange: setSearch, placeholder: 'Search teams or grounds' }}
                rows={rows}
                columns={[
                    { id: 'match', label: 'Match', primary: true, render: (t) => <NameCell name={match(t)} sub={`${t.stage} · ${t.venue_name}`} image={t.hero_image ? assetPath(t.hero_image) : undefined} icon="fa-futbol" /> },
                    { id: 'kickoff', label: 'Kick-off', width: '11.5rem', render: (t) => formatKickoff(t.kickoff_at) },
                    { id: 'price', label: 'Base price', width: '6.5rem', align: 'right', render: (t) => formatMoney(t.price, t.currency) },
                    { id: 'sold', label: 'Sold', width: 'min(14rem, 40vw)', phone: true, render: (t) => <CapacityBar sold={t.sold} capacity={t.capacity} pct={t.sold_pct} /> },
                    { id: 'state', label: 'Status', width: '6.5rem', render: (t) => <Pill tone={t.is_active ? 'approved' : 'rejected'}>{t.is_active ? 'On sale' : 'Paused'}</Pill> },
                ]}
                record={(t) => ({
                    label: match(t),
                    actions: [
                        { id: 'pricing', label: 'Seat prices', icon: 'fa-tags', variant: 'primary', href: route('partner.pricing.index', { ticket: t.id }, false) },
                        { id: 'boxes', label: 'Boxes', icon: 'fa-glass-cheers', href: route('partner.hospitality.index', { ticket: t.id }, false) },
                    ],
                })}
                card={(t) => ({
                    title: match(t),
                    eyebrow: t.stage,
                    desc: `${t.venue_name}, ${t.venue_city}`,
                    accent: '#8b5cf6',
                    cover: t.hero_image ? assetPath(t.hero_image) : undefined,
                    status: t.is_active ? 'On sale' : 'Paused',
                    meta: [
                        { label: 'Kick-off', value: formatKickoff(t.kickoff_at) },
                        { label: 'Sold', value: `${formatNumber(t.sold)} of ${formatNumber(t.capacity)}` },
                    ],
                })}
                empty={{ icon: 'fa-ticket-alt', title: tickets.length ? 'Nothing matches' : 'No matches on sale', body: tickets.length ? 'Pick “All matches”, or clear the search.' : 'TFE adds your matches with you. Send us a message to list one.' }}
            />
        </PartnerLayout>
    );
}
