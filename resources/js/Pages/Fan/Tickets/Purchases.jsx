import React from 'react';
import FanLayout from '@/Layouts/FanLayout';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { formatKickoff, formatMoney, statusLabel } from '@/lib/utils';

export const ORDER_TONE = { pending_payment: 'pending', confirmed: 'approved', expired: 'rejected', refund_due: 'info' };

const match = (p) => (p.ticket ? `${p.ticket.home_team} vs ${p.ticket.away_team}` : `Order ${p.reference}`);

/** What was bought. A snapshot from the day, so it still reads right if the tier has gone since. */
const seats = (p) => {
    if (p.box_name) return `${p.box_name}, the whole box`;
    return p.seat_label || [p.tier_name, p.block_code && `Block ${p.block_code}`].filter(Boolean).join(' · ') || '—';
};

const COLUMNS = [
    { id: 'match', label: 'Match', primary: true, render: (p) => <NameCell name={match(p)} sub={`${formatKickoff(p.ticket?.kickoff_at)} · ${p.ticket?.venue_name || ''}`} icon="fa-ticket-alt" /> },
    { id: 'seats', label: 'Seats', width: '15rem', render: (p) => <span className="dash-stack">{seats(p)}<small>{p.quantity} {p.quantity === 1 ? 'seat' : 'seats'}</small></span> },
    { id: 'total', label: 'Total', width: '8rem', align: 'right', render: (p) => formatMoney(p.total, p.currency) },
    { id: 'status', label: 'Status', width: '10rem', phone: true, render: (p) => <Pill tone={ORDER_TONE[p.status]}>{statusLabel(p.status)}</Pill> },
];

/** The fan's ticket orders. */
export default function TicketsPurchases({ purchases = [] }) {
    return (
        <FanLayout title="My tickets">
            <RecordsPage
                hero={{
                    title: 'My tickets',
                    subtitle: 'Your orders and receipts.',
                    breadcrumbs: [{ label: 'Tickets', href: route('fan.tickets.index', {}, false) }, { label: 'My tickets' }],
                }}
                label="My tickets"
                rows={purchases}
                columns={COLUMNS}
                record={(p) => ({
                    label: match(p),
                    actions: [{
                        id: 'open',
                        label: p.status === 'pending_payment' ? 'Pay now' : 'Open order',
                        icon: p.status === 'pending_payment' ? 'fa-lock' : 'fa-receipt',
                        variant: 'primary',
                        href: route('fan.tickets.orders.show', p.id, false),
                    }],
                })}
                actions={[{ id: 'browse', label: 'Browse tickets', icon: 'fa-ticket-alt', href: route('fan.tickets.index', {}, false) }]}
                empty={{ icon: 'fa-receipt', title: 'No tickets yet', body: 'Orders you make appear here, with their receipts.' }}
            />
        </FanLayout>
    );
}
