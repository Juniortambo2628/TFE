import React from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { RecordList } from '@/Components/Common/DashboardBlocks';
import { Figures } from '@/Components/Common/RecordsPage';
import { AdminAreaChart } from '@/Components/Admin/AdminChart';
import { formatNumber, statusLabel } from '@/lib/utils';

const ranked = (rows, icon, empty, label = (name) => name) => (
    <RecordList
        empty={empty}
        emptyIcon={icon}
        rows={rows.map((r) => ({ id: r.partner, icon, title: label(r.partner), end: formatNumber(Number(r.referrals)) }))}
    />
);

/**
 * Reach. TFE counts connections, not money: fans reached, partners they were
 * connected to, and what was sent to each. Money moves on the partners' side.
 */
export default function Analytics({ signups30d = [], referrals = {}, stats = {} }) {
    return (
        <AdminLayout title="Analytics">
            <DashboardPage
                hero={{ title: 'Analytics', subtitle: 'Fans reached, and what they were sent on to.', breadcrumbs: [{ label: 'Analytics' }] }}
                summary={<Figures items={[
                    { label: 'Fans', value: formatNumber(stats.total_fans ?? 0), hint: `${stats.new_fans_30d ?? 0} in 30 days` },
                    { label: 'Verified partners', value: formatNumber(stats.active_partners ?? 0) },
                    { label: 'Live listings', value: formatNumber(stats.active_listings ?? 0) },
                    { label: 'Referrals sent', value: formatNumber(stats.total_referrals ?? 0), hint: 'Tickets and loans' },
                ]} />}
                sectionsTitle="Reports"
                sections={[
                    {
                        id: 'fans',
                        label: 'New fans',
                        icon: 'fa-chart-area',
                        description: 'Fans who signed up each day, over the last 30 days.',
                        render: () => <AdminAreaChart data={signups30d} index="date" category="count" colour="cyan" yAxisWidth={40} />,
                    },
                    {
                        id: 'tickets',
                        label: 'Ticket orders',
                        icon: 'fa-ticket',
                        group: 'Sent to partners',
                        description: 'Paid orders, by the partner who sold them.',
                        render: () => ranked(referrals.ticket_purchases || [], 'fa-ticket', 'No paid orders yet'),
                    },
                    {
                        id: 'loans',
                        label: 'Loan requests',
                        icon: 'fa-hand-holding-dollar',
                        group: 'Sent to partners',
                        description: 'Requests, by the finance partner they went to.',
                        render: () => ranked(referrals.loan_referrals || [], 'fa-hand-holding-dollar', 'No loan requests yet'),
                    },
                    {
                        id: 'plans',
                        label: 'Trip plans',
                        icon: 'fa-suitcase',
                        group: 'Sent to partners',
                        description: 'Plans fans saved, by where each one is with its partner.',
                        render: () => ranked(referrals.budget_referrals || [], 'fa-suitcase', 'No plans yet', statusLabel),
                    },
                ]}
            />
        </AdminLayout>
    );
}
