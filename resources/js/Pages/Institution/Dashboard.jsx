import React, { useState } from 'react';
import InstitutionLayout from '@/Layouts/InstitutionLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import MinorsBadge from '@/Components/Common/MinorsBadge';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import SchoolGroupWizard from '@/Components/Fan/SchoolGroupWizard';
import { router } from '@inertiajs/react';
import { formatMoney, formatNumber } from '@/lib/utils';

const BOXES = {
    all: () => true,
    undeclared: (t) => !t.school_group,
    declared: (t) => !!t.school_group,
};

/**
 * The group dashboard (Sprint 62): how many young people the institution
 * answers for on TFE, and which of its trips a partner is looking at with no
 * declaration behind them. Those come first: it is the gap the declaration
 * exists to close.
 */
export default function InstitutionDashboard({ institution, trips = [], stats }) {
    const [box, setBox] = useState(stats.undeclared > 0 ? 'undeclared' : 'all');
    const [declareFor, setDeclareFor] = useState(null);
    const [withdrawFrom, setWithdrawFrom] = useState(null);
    const plan = () => router.visit(route('fan.budget-calculator'));

    return (
        <InstitutionLayout title="Group Dashboard">
            <RecordsPage
                hero={{
                    title: institution?.institution_name || 'Your institution',
                    subtitle: [institution?.type_label, institution?.location].filter(Boolean).join(' · ')
                        || 'Plan and declare group trips in one place.',
                    breadcrumbs: [{ label: 'Group Dashboard' }],
                }}
                label="Group trips"
                figures={[
                    { label: 'Awaiting declaration', value: stats.undeclared, hint: stats.undeclared > 0 ? 'A partner may be quoting' : undefined },
                    { label: 'Travellers under 18', value: formatNumber(stats.minors), hint: `${formatNumber(stats.adults)} adults` },
                    { label: 'Awaiting partner', value: stats.awaiting_partner },
                ]}
                panel={{
                    id: 'trips',
                    title: 'Group trips',
                    icon: 'fa-route',
                    items: [
                        { id: 'undeclared', label: 'Need a declaration', icon: 'fa-triangle-exclamation', count: stats.undeclared },
                        { id: 'declared', label: 'Declared', icon: 'fa-file-signature', count: stats.declared },
                        { id: 'all', label: 'All trips', icon: 'fa-route', count: stats.trips },
                    ],
                    activeId: box,
                    onChange: setBox,
                    // Stated, never assumed: an account that could call
                    // itself verified would make the word mean nothing.
                    footer: institution && !institution.is_verified
                        ? 'You can plan and declare now. TFE verifies your institution before a group booking is confirmed; a registration number on your institution page speeds that up.'
                        : undefined,
                }}
                cardDescription={box === 'undeclared'
                    ? 'A partner sees a trip as soon as it is saved. Until you declare, it says nothing about the group or its minors.'
                    : undefined}
                actions={[{ id: 'plan', label: 'Plan a trip', icon: 'fa-plus', variant: 'primary', onClick: plan }]}
                rows={trips.filter(BOXES[box])}
                columns={[
                    { id: 'trip', label: 'Trip', primary: true, render: (t) => <NameCell name={t.name} sub={`${t.reference_id} · ${formatMoney(t.total_cost, t.currency)}`} icon="fa-route" /> },
                    {
                        id: 'party',
                        label: 'Travelling party',
                        width: '13rem',
                        phone: true,
                        render: (t) => (t.school_group ? (
                            <span className="dash-stack">
                                <span>{t.school_group.party_summary}</span>
                                <MinorsBadge group={t.school_group} compact />
                                {!t.school_group.is_complete && <span className="tfe-form-error">Incomplete</span>}
                            </span>
                        ) : <Pill tone="pending">Not declared</Pill>),
                    },
                    { id: 'official', label: 'Declared by', width: '11rem', render: (t) => (t.school_group ? <NameCell name={t.school_group.official_name} sub={t.school_group.declared_at} /> : '—') },
                    { id: 'partner', label: 'Partner', width: '7rem', render: (t) => <Pill tone={t.status === 'approved' ? 'approved' : 'pending'}>{t.status === 'approved' ? 'Quoted' : 'Waiting'}</Pill> },
                ]}
                record={(t) => ({
                    label: t.name,
                    actions: [
                        { id: 'declare', label: t.school_group ? 'Amend declaration' : 'Declare group', icon: 'fa-file-signature', variant: 'primary', onClick: () => setDeclareFor(t) },
                        { id: 'withdraw', label: 'Withdraw declaration', icon: 'fa-trash', variant: 'danger', hidden: !t.school_group, onClick: () => setWithdrawFrom(t) },
                    ],
                })}
                empty={{
                    icon: 'fa-school',
                    title: box === 'undeclared' && trips.length ? 'Every trip is declared' : 'No trips here',
                    body: 'Plan a trip from the toolbar, then declare who is travelling.',
                }}
            >
                {/* Keyed: useForm reads its values on first mount only (Sprint 57). */}
                {declareFor && (
                    <SchoolGroupWizard key={declareFor.id} open itinerary={declareFor} institution={institution} onClose={() => setDeclareFor(null)} />
                )}
                <ConfirmationDialog
                    open={!!withdrawFrom}
                    onOpenChange={(open) => !open && setWithdrawFrom(null)}
                    title="Withdraw this declaration?"
                    description="The travel partner will stop seeing that this is a group trip, including the minors flag. Withdraw it only if the declaration was made on the wrong plan."
                    confirmText="Withdraw declaration"
                    onConfirm={() => router.delete(route('fan.budgets.school-group.destroy', withdrawFrom.id), {
                        preserveScroll: true,
                        preserveState: true,
                        onSuccess: () => setWithdrawFrom(null),
                    })}
                />
            </RecordsPage>
        </InstitutionLayout>
    );
}
