import React from 'react';
import { useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { FieldGrid } from '@/Components/Common/FormFields';
import MinorsBadge, { SchoolDeclarationPanel } from '@/Components/Common/MinorsBadge';
import { Figures } from '@/Components/Common/RecordsPage';
import LoanReviewPanel from '@/Components/Partner/LoanReviewPanel';
import { formatMoney, statusLabel } from '@/lib/utils';

const ICONS = {
    flights: 'fa-plane',
    hotel: 'fa-hotel',
    accommodation: 'fa-bed',
    tickets: 'fa-ticket-alt',
    transport: 'fa-car',
    meals: 'fa-utensils',
};
const label = (category) => statusLabel(category);

/** One request: a fan's trip to quote, or (a finance partner) a loan to decide. */
export default function RequestView({ budget, variant = 'travel', loan = null }) {
    const finance = variant === 'finance' && loan;
    return (
        <PartnerLayout title={finance ? loan.reference_id : budget.reference_id}>
            {finance ? <LoanReviewPanel loan={loan} /> : <TripQuote budget={budget} />}
        </PartnerLayout>
    );
}

function TripQuote({ budget }) {
    const currency = budget.currency || 'USD';
    const original = budget.original_breakdown || {};
    const form = useForm({
        partner_breakdown: Object.fromEntries(Object.entries(budget.partner_breakdown || original).map(([k, v]) => [k, String(v ?? 0)])),
        partner_notes: budget.partner_notes || '',
        document: null,
    });
    const { data, setData } = form;
    const lines = Object.entries(data.partner_breakdown);
    // A plan with no breakdown keeps its one figure.
    const total = lines.length
        ? lines.reduce((sum, [, cost]) => sum + (parseFloat(cost) || 0), 0)
        : Number(budget.partner_cost || budget.original_cost) || 0;

    const send = (status) => {
        form.transform((d) => ({
            partner_breakdown: Object.fromEntries(Object.entries(d.partner_breakdown).map(([k, v]) => [k, parseFloat(v) || 0])),
            partner_notes: d.partner_notes,
            partner_cost: total,
            status,
            _method: 'put',
            ...(d.document && { document: d.document }),
        }));
        form.post(route('partner.requests.update', budget.id), {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setData('document', null),
        });
    };

    const group = budget.school_group;
    const status = budget.partner_status || 'pending';

    return (
        <DashboardPage
            hero={{
                title: budget.reference_id,
                subtitle: status === 'pending' ? 'Waiting for your quote.' : `${statusLabel(status)}. You can still change it.`,
                breadcrumbs: [{ label: 'Requests', href: route('partner.requests', undefined, false) }, { label: budget.reference_id }],
            }}
            summary={<Figures items={[
                { label: 'Their estimate', value: formatMoney(budget.original_cost, currency) },
                { label: 'Your quote', value: formatMoney(total, currency) },
            ]} />}
            toolbar={{ actions: [
                { id: 'approve', label: 'Approve quote', icon: 'fa-check', variant: 'primary', disabled: form.processing, onClick: () => send('approved') },
                { id: 'save', label: 'Send changed quote', icon: 'fa-pen', disabled: form.processing, onClick: () => send('modified') },
                { id: 'reject', label: 'Decline', icon: 'fa-ban', variant: 'danger', disabled: form.processing, onClick: () => send('rejected') },
            ] }}
            sectionsTitle="Request"
            panel={{
                contentLabel: 'The trip',
                contentIcon: 'fa-suitcase-rolling',
                content: (
                    <FactList
                        facts={[
                            ['Matches', budget.match_ids?.length || 0],
                            ['Nights', budget.nights || 0],
                            ['Stay', budget.accommodation_level && statusLabel(budget.accommodation_level)],
                            ['Flights', budget.flight_class && statusLabel(budget.flight_class)],
                        ]}
                    />
                ),
            }}
            sections={[
                {
                    id: 'quote',
                    label: 'Quote',
                    icon: 'fa-calculator',
                    description: 'Change a price and the total follows.',
                    flush: true,
                    render: () => (
                        <div className="table-responsive" tabIndex={0} role="region" aria-label="Quote">
                            <table className="tfe-table">
                                <thead>
                                    <tr><th scope="col">Item</th><th scope="col">Estimate</th><th scope="col">Your price ({currency})</th><th scope="col">Difference</th></tr>
                                </thead>
                                <tbody>
                                    {lines.map(([category, cost]) => {
                                        const diff = (parseFloat(cost) || 0) - (Number(original[category]) || 0);
                                        return (
                                            <tr key={category}>
                                                <th scope="row"><i className={`fas ${ICONS[category.toLowerCase()] || 'fa-tag'} me-2`} aria-hidden="true" />{label(category)}</th>
                                                <td>{formatMoney(original[category] || 0, currency)}</td>
                                                <td>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        className="tfe-input tfe-input--sm"
                                                        aria-label={`Your price for ${label(category)}`}
                                                        value={cost}
                                                        onChange={(e) => setData('partner_breakdown', { ...data.partner_breakdown, [category]: e.target.value })}
                                                    />
                                                </td>
                                                <td>{diff === 0 ? '—' : `${diff > 0 ? '+' : ''}${formatMoney(diff, currency)}`}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <th scope="row">Total</th>
                                        <td>{formatMoney(budget.original_cost, currency)}</td>
                                        <td colSpan={2}><strong>{formatMoney(total, currency)}</strong></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    ),
                },
                {
                    id: 'notes',
                    label: 'Note and document',
                    icon: 'fa-paperclip',
                    description: 'Sent to the fan with the quote.',
                    render: () => (
                        <>
                            <FieldGrid
                                form={form}
                                prefix="quote"
                                fields={[
                                    { name: 'partner_notes', label: 'Note for the fan', type: 'textarea', rows: 6, wide: true, placeholder: 'What is included, special offers, anything they should know.' },
                                    {
                                        name: 'document',
                                        label: 'Document',
                                        type: 'file',
                                        wide: true,
                                        accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png',
                                        help: data.document ? `${data.document.name} goes with the quote.` : 'PDF, Word or a picture, up to 5MB.',
                                    },
                                ]}
                            />
                            {budget.document_url && (
                                <a href={budget.document_url} className="tfe-btn mt-3" download>
                                    <i className="fas fa-file-arrow-down" aria-hidden="true" /> Open the current document
                                </a>
                            )}
                        </>
                    ),
                },
                group && {
                    id: 'group',
                    label: 'School group',
                    icon: 'fa-school',
                    description: 'Who declared this group, and who is travelling.',
                    render: () => <SchoolDeclarationPanel group={group} />,
                },
            ].filter(Boolean)}
        >
            {/* On every section: minors on a trip must never be a click away. */}
            {group?.involves_minors && <MinorsBadge group={group} />}
        </DashboardPage>
    );
}
