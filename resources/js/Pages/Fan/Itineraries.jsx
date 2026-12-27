import React, { useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import MinorsBadge from '@/Components/Common/MinorsBadge';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import SchoolGroupWizard from '@/Components/Fan/SchoolGroupWizard';
import { formatMoney, statusLabel } from '@/lib/utils';

const STATUS = {
    approved: { tone: 'approved', label: 'Quoted' },
    modified: { tone: 'pending', label: 'Revised' },
    confirmed: { tone: 'info', label: 'Booked' },
    rejected: { tone: 'rejected', label: 'Declined' },
};
const canAccept = (i) => ['approved', 'modified'].includes(i.status) && i.is_active;

/** The fan's saved plans and what partners quoted for them. */
export default function Itineraries({ itineraries = [] }) {
    const isInstitution = usePage().props.auth?.user?.account_type === 'institution';
    const [accepting, setAccepting] = useState(null);
    const [group, setGroup] = useState(null);
    const [withdrawing, setWithdrawing] = useState(null);

    // A quote's notification opens its accept dialog (?accept=<id>).
    useEffect(() => {
        const wanted = Number(new URLSearchParams(window.location.search).get('accept'));
        const plan = itineraries.find((i) => i.id === wanted);
        if (plan && canAccept(plan)) setAccepting(plan);
    }, []);

    return (
        <FanLayout title="My itineraries">
            <RecordsPage
                hero={{ title: 'My itineraries', subtitle: 'Your saved plans, and what partners quoted for them.', breadcrumbs: [{ label: 'My itineraries' }] }}
                label="My itineraries"
                rows={itineraries}
                columns={[
                    { id: 'name', label: 'Plan', primary: true, render: (i) => <NameCell name={i.name} sub={i.next_step || `${i.reference_id} · ${i.created_at}`} icon={i.is_active ? 'fa-star' : 'fa-route'} /> },
                    {
                        id: 'trip',
                        label: 'Trip',
                        width: '11rem',
                        render: (i) => (
                            <span className="dash-stack">
                                {i.match_count} {Number(i.match_count) === 1 ? 'match' : 'matches'}
                                <small>{[i.accommodation, i.flight].filter(Boolean).map(statusLabel).join(' · ')}</small>
                            </span>
                        ),
                    },
                    ...(itineraries.some((i) => i.school_group) ? [{
                        id: 'group',
                        label: 'School group',
                        width: '12.5rem',
                        render: (i) => i.school_group && (
                            <span className="dash-stack">
                                <span className="dash-wrap">{i.school_group.party_summary}</span>
                                <MinorsBadge group={i.school_group} compact />
                            </span>
                        ),
                    }] : []),
                    {
                        id: 'cost',
                        label: 'Cost',
                        width: '8.5rem',
                        align: 'right',
                        render: (i) => (
                            <span className="dash-stack dash-stack--end">
                                {formatMoney(i.partner_cost > 0 ? i.partner_cost : i.total_cost, i.currency)}
                                <small>{i.partner_cost > 0 ? 'partner quote' : 'your estimate'}</small>
                            </span>
                        ),
                    },
                    { id: 'status', label: 'Status', width: '7.5rem', phone: true, render: (i) => <Pill tone={STATUS[i.status]?.tone || 'pending'}>{STATUS[i.status]?.label || 'Waiting'}</Pill> },
                ]}
                record={(i) => ({
                    label: i.name,
                    actions: [
                        { id: 'accept', label: 'Accept & pay', icon: 'fa-check-circle', variant: 'primary', hidden: !canAccept(i), onClick: () => setAccepting(i) },
                        { id: 'edit', label: 'Edit plan', icon: 'fa-edit', href: route('fan.budget-calculator', { id: i.id }, false) },
                        { id: 'document', label: 'Quote document', icon: 'fa-file-arrow-down', hidden: !i.document_url, onClick: () => window.location.assign(i.document_url) },
                        // School accounts only: an individual fan's plan is not a
                        // school trip. One that is already declared stays viewable.
                        { id: 'group', label: i.school_group ? 'School group' : 'Declare school group', icon: 'fa-school', hidden: !isInstitution && !i.school_group, onClick: () => setGroup(i) },
                        { id: 'withdraw', label: 'Withdraw declaration', icon: 'fa-trash', variant: 'danger', hidden: !i.school_group, onClick: () => setWithdrawing(i) },
                    ],
                })}
                actions={[{ id: 'new', label: 'New plan', icon: 'fa-plus', variant: 'primary', href: route('fan.budget-calculator', {}, false) }]}
                empty={{ icon: 'fa-route', title: 'No plans yet', body: 'Start one from the toolbar: pick matches, a hotel and a package, and see what it costs.' }}
            >
                {group && <SchoolGroupWizard key={group.id} open itinerary={group} onClose={() => setGroup(null)} />}
                <ConfirmationDialog
                    open={!!withdrawing}
                    onOpenChange={(open) => !open && setWithdrawing(null)}
                    title="Withdraw this declaration?"
                    description="The travel partner will stop seeing that this is a school group, including the minors flag. Withdraw it only if the declaration was made on the wrong plan."
                    onConfirm={() => router.delete(route('fan.budgets.school-group.destroy', withdrawing.id), { preserveScroll: true, onSuccess: () => setWithdrawing(null) })}
                    confirmText="Withdraw declaration"
                />
                <ConfirmationDialog
                    open={!!accepting}
                    onOpenChange={(open) => !open && setAccepting(null)}
                    title={`Accept "${accepting?.name || ''}"?`}
                    description={accepting ? `This books the trip at ${formatMoney(accepting.partner_cost > 0 ? accepting.partner_cost : accepting.total_cost, accepting.currency)}. You pay on the next page.` : ''}
                    onConfirm={() => router.post(route('fan.budget.confirm', accepting.id), {}, { onSuccess: () => setAccepting(null) })}
                    confirmText="Accept & pay"
                />
            </RecordsPage>
        </FanLayout>
    );
}
