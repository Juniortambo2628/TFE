import React, { useState } from 'react';
import FanLayout from '@/Layouts/FanLayout';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { formatMoney, statusLabel } from '@/lib/utils';

const KINDS = { booking: 'Booking', rsvp: 'Event' };
const TONE = { confirmed: 'approved', attending: 'approved', cancelled: 'rejected', not_attending: 'rejected' };

const COLUMNS = [
    { id: 'title', label: 'What', primary: true, render: (a) => <NameCell name={a.title} sub={KINDS[a.type]} icon={a.icon} /> },
    { id: 'status', label: 'Status', width: '10rem', phone: true, render: (a) => <Pill tone={TONE[a.status] || 'pending'}>{statusLabel(a.status)}</Pill> },
    { id: 'amount', label: 'Amount', width: '9rem', align: 'right', render: (a) => (a.amount > 0 ? formatMoney(a.amount, a.currency) : '') },
    { id: 'date', label: 'Date', width: '9rem', render: (a) => a.date },
];

/** Everything the fan has booked or signed up for, newest first. */
export default function Activities({ activities = [] }) {
    const [kind, setKind] = useState('all');
    const count = (k) => activities.filter((a) => a.type === k).length;
    return (
        <FanLayout title="Activity">
            <RecordsPage
                hero={{ title: 'Activity', subtitle: 'What you have booked and signed up for.', breadcrumbs: [{ label: 'Activity' }] }}
                label="Activity"
                rows={activities.filter((a) => kind === 'all' || a.type === kind)}
                columns={COLUMNS}
                record={(a) => ({ label: a.title, actions: [{ id: 'open', label: 'Open', icon: 'fa-arrow-right', variant: 'primary', href: new URL(a.href).pathname }] })}
                panel={{
                    id: 'activity',
                    title: 'Show',
                    icon: 'fa-clock-rotate-left',
                    items: [
                        { id: 'all', label: 'Everything', icon: 'fa-list', count: activities.length },
                        { id: 'booking', label: 'Bookings', icon: 'fa-suitcase', count: count('booking') },
                        { id: 'rsvp', label: 'Events', icon: 'fa-calendar', count: count('rsvp') },
                    ],
                    activeId: kind,
                    onChange: setKind,
                }}
                empty={{ icon: 'fa-clock', title: 'Nothing here yet', body: 'Bookings and events you join appear here.' }}
            />
        </FanLayout>
    );
}
