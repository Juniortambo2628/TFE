import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import MinorsBadge from '@/Components/Common/MinorsBadge';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { REQUEST_TONE } from '@/Components/Partner/requestTone';
import { formatMoney, formatNumber, statusLabel } from '@/lib/utils';

const STATUSES = {
    pending: { label: 'Waiting for you', icon: 'fa-clock' },
    modified: { label: 'Changed quote', icon: 'fa-pen' },
    approved: { label: 'Approved', icon: 'fa-check' },
    disbursed: { label: 'Paid out', icon: 'fa-coins', finance: true },
    rejected: { label: 'Declined', icon: 'fa-ban' },
};

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : one.endsWith('h') ? 'es' : 's'}`;

/**
 * Convert: the briefs from fans who picked one of this partner's listings, or
 * the loan applications sent to a finance partner. Counts come from the rows,
 * so they cannot disagree with the list.
 */
export default function Requests({ requests = [], variant = 'travel', hasListings = true }) {
    const [status, setStatus] = useState('all');
    const [search, setSearch] = useState('');
    const isFinance = variant === 'finance';
    const who = (r) => (isFinance ? r.applicant_name : r.fan?.name) || 'A fan';

    const q = search.trim().toLowerCase();
    const rows = requests.filter((r) => (status === 'all' || r.status === status)
        && (!q || [r.reference_id, r.name, r.purpose, who(r)].some((v) => String(v || '').toLowerCase().includes(q))));
    const count = (s) => requests.filter((r) => r.status === s).length;
    const shown = Object.entries(STATUSES).filter(([id, s]) => (isFinance ? id !== 'modified' : !s.finance));

    return (
        <PartnerLayout title="Requests">
            <RecordsPage
                hero={{
                    title: isFinance ? 'Financing requests' : 'Requests',
                    subtitle: isFinance ? 'Applications fans sent to your desk.' : 'Trips fans planned around one of your listings.',
                    breadcrumbs: [{ label: 'Requests' }],
                }}
                label={isFinance ? 'Financing requests' : 'Requests'}
                figures={[
                    { label: 'In all', value: formatNumber(requests.length) },
                    { label: 'Waiting for you', value: formatNumber(count('pending')) },
                    { label: 'Approved', value: formatNumber(count('approved')) },
                ]}
                panel={{
                    id: 'requests',
                    title: 'Status',
                    icon: 'fa-inbox',
                    subtitle: `${formatNumber(rows.length)} shown`,
                    items: [
                        { id: 'all', label: 'All requests', icon: 'fa-inbox', count: requests.length },
                        ...shown.map(([id, s]) => ({ id, label: s.label, icon: s.icon, group: 'Status', count: count(id) })),
                    ],
                    activeId: status,
                    onChange: setStatus,
                }}
                search={{ value: search, onChange: setSearch, placeholder: isFinance ? 'Search reference or person' : 'Search trip or fan' }}
                rows={rows}
                columns={[
                    {
                        id: 'trip',
                        label: isFinance ? 'Applicant' : 'Trip',
                        primary: true,
                        render: (r) => (isFinance
                            ? <NameCell name={who(r)} sub={`${r.reference_id} · ${r.purpose || 'Trip financing'}`} icon="fa-hand-holding-usd" />
                            : <NameCell name={r.name || r.reference_id} sub={`${who(r)} · ${r.reference_id}`} icon="fa-suitcase" />),
                    },
                    !isFinance && {
                        id: 'party',
                        label: 'Trip size',
                        width: '12.5rem',
                        render: (r) => (
                            <span className="dash-stack">
                                <span>{[r.nights && plural(r.nights, 'night'), r.match_count && plural(r.match_count, 'match')].filter(Boolean).join(' · ') || '—'}</span>
                                {r.school_group && <small className="dash-wrap">{r.school_group.party_summary}</small>}
                                <MinorsBadge group={r.school_group} compact />
                            </span>
                        ),
                    },
                    { id: 'cost', label: isFinance ? 'Amount' : 'Estimate', width: '8rem', align: 'right', render: (r) => formatMoney(r.total_cost, r.currency) },
                    { id: 'status', label: 'Status', width: '10rem', phone: true, render: (r) => <Pill tone={REQUEST_TONE[r.status]}>{STATUSES[r.status]?.label || statusLabel(r.status)}</Pill> },
                    { id: 'created', label: 'Received', width: '8.5rem', render: (r) => r.received_on },
                ].filter(Boolean)}
                record={(r) => ({
                    label: r.reference_id,
                    actions: [{ id: 'review', label: 'Review', icon: 'fa-eye', variant: 'primary', href: route(isFinance ? 'partner.loans.show' : 'partner.requests.show', r.id, false) }],
                })}
                empty={requests.length ? { icon: 'fa-inbox', title: 'Nothing matches', body: 'Try another status, or clear the search.' } : {
                    icon: 'fa-inbox',
                    title: 'No requests yet',
                    body: isFinance ? 'Applications sent to your desk appear here.'
                        : hasListings ? 'Trips from fans who pick your listings appear here.'
                            : 'Fans reach you by planning a trip around one of your listings.',
                    children: !isFinance && !hasListings && <Link href={route('partner.listings.index')} className="tfe-btn tfe-btn--filled">Publish a listing</Link>,
                }}
            />
        </PartnerLayout>
    );
}
