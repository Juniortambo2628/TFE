import React, { useState } from 'react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import useUrlSearch from '@/hooks/useUrlSearch';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { REQUEST_TONE } from '@/Components/Partner/requestTone';
import { formatDate, formatMoney, formatNumber, statusLabel } from '@/lib/utils';
import { METHOD_LABELS } from '@/lib/ticketOrder';

const STATUSES = {
    confirmed: { label: 'Paid', icon: 'fa-circle-check' },
    pending_payment: { label: 'Waiting for payment', icon: 'fa-clock' },
    refund_due: { label: 'Refund due', icon: 'fa-rotate-left' },
};

/** Every order for this partner's matches: paid, held while a fan pays, and refunds due. */
export default function TicketSales({ sales = [] }) {
    const [status, setStatus] = useState('all');
    const [search, setSearch] = useUrlSearch();
    const q = search.trim().toLowerCase();
    const rows = sales.filter((s) => (status === 'all' || s.status === status)
        && (!q || [s.reference, s.match, s.item, s.user?.name, s.user?.email].some((v) => String(v || '').toLowerCase().includes(q))));
    const count = (id) => sales.filter((s) => s.status === id).length;

    return (
        <PartnerLayout title="Sales">
            <RecordsPage
                hero={{ title: 'Sales', subtitle: 'Ticket orders for your matches.', breadcrumbs: [{ label: 'Sales' }] }}
                label="Ticket sales"
                figures={[
                    { label: 'Orders', value: formatNumber(sales.length) },
                    { label: 'Paid', value: formatNumber(count('confirmed')) },
                    { label: 'Waiting for payment', value: formatNumber(count('pending_payment')) },
                ]}
                panel={{
                    id: 'sales',
                    title: 'Orders',
                    icon: 'fa-cash-register',
                    subtitle: `${formatNumber(rows.length)} shown`,
                    items: [
                        { id: 'all', label: 'All orders', icon: 'fa-receipt', count: sales.length },
                        ...Object.entries(STATUSES).map(([id, s]) => ({ id, label: s.label, icon: s.icon, group: 'Status', count: count(id) })),
                    ],
                    activeId: status,
                    onChange: setStatus,
                }}
                search={{ value: search, onChange: setSearch, placeholder: 'Search orders, fans or matches' }}
                rows={rows}
                columns={[
                    { id: 'item', label: 'Order', primary: true, render: (s) => <NameCell name={s.match || 'A match'} sub={`${s.item || 'Seats'} · ${s.quantity} ${s.quantity === 1 ? 'seat' : 'seats'}`} icon="fa-ticket-alt" /> },
                    { id: 'fan', label: 'Fan', width: '9.5rem', render: (s) => <NameCell name={s.user?.name || '—'} sub={s.user?.email} /> },
                    { id: 'placed', label: 'Placed', width: '8.5rem', render: (s) => <NameCell name={formatDate(s.created_at)} sub={s.reference} /> },
                    { id: 'total', label: 'Total', width: '9.5rem', align: 'right', render: (s) => <NameCell name={formatMoney(s.total, s.currency)} sub={METHOD_LABELS[s.paid_with] || METHOD_LABELS.card} /> },
                    { id: 'status', label: 'Status', width: '9.5rem', phone: true, render: (s) => <Pill tone={REQUEST_TONE[s.status]}>{STATUSES[s.status]?.label || statusLabel(s.status)}</Pill> },
                ]}
                empty={{ icon: 'fa-cash-register', title: sales.length ? 'Nothing matches' : 'No orders yet', body: sales.length ? 'Pick “All orders”, or clear the search.' : 'Orders for your matches appear here as fans buy them.' }}
            />
        </PartnerLayout>
    );
}
