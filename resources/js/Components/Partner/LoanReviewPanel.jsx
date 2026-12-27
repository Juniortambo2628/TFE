import React from 'react';
import { useForm } from '@inertiajs/react';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { FieldGrid } from '@/Components/Common/FormFields';
import { Figures } from '@/Components/Common/RecordsPage';
import { formatMoney, statusLabel } from '@/lib/utils';

/** A finance partner's page for one loan application (Partner/RequestView). */
export default function LoanReviewPanel({ loan }) {
    const form = useForm({ interest_rate: loan.interest_rate ?? '', notes: loan.notes ?? '' });
    const { status } = loan;

    const decide = (next) => {
        form.transform((d) => ({ status: next, interest_rate: d.interest_rate || null, notes: d.notes || null }));
        form.put(route('partner.loans.update', loan.id), { preserveScroll: true, preserveState: true });
    };

    return (
        <DashboardPage
            hero={{
                title: loan.reference_id,
                subtitle: `${loan.applicant.name} · ${loan.applicant.email}`,
                breadcrumbs: [{ label: 'Requests', href: route('partner.requests', undefined, false) }, { label: loan.reference_id }],
            }}
            summary={<Figures items={[
                { label: 'Asked for', value: formatMoney(loan.amount) },
                { label: 'Status', value: status === 'disbursed' ? 'Paid out' : statusLabel(status) },
            ]} />}
            toolbar={{ actions: [
                { id: 'approve', label: 'Approve', icon: 'fa-check', variant: 'primary', hidden: ['approved', 'disbursed'].includes(status), disabled: form.processing, onClick: () => decide('APPROVED') },
                { id: 'disburse', label: 'Mark paid out', icon: 'fa-coins', variant: 'primary', hidden: status !== 'approved', disabled: form.processing, onClick: () => decide('DISBURSED') },
                { id: 'reject', label: 'Decline', icon: 'fa-ban', variant: 'danger', hidden: ['rejected', 'disbursed'].includes(status), disabled: form.processing, onClick: () => decide('REJECTED') },
            ] }}
            panel={{
                id: 'loan',
                title: 'The application',
                icon: 'fa-file-invoice-dollar',
                content: (
                    <FactList
                        facts={[
                            ['For', loan.purpose || 'Trip financing'],
                            ['Sent', loan.created_at],
                            ['Trip', loan.budget?.reference_id],
                            ['Trip cost', loan.budget && formatMoney(loan.budget.total_cost, loan.budget.currency)],
                            ['Nights', loan.budget?.nights],
                        ]}
                    />
                ),
            }}
            card={{ title: 'Your decision', description: 'Fill these in, then decide on the toolbar. The applicant is told straight away.' }}
        >
            <FieldGrid
                form={form}
                prefix="loan"
                fields={[
                    { name: 'interest_rate', label: 'Interest rate (%)', type: 'number', min: 0, max: 100, step: '0.01', placeholder: '12.5' },
                    { name: 'notes', label: 'Note for the applicant', type: 'textarea', rows: 5, wide: true, placeholder: 'Your reasons, the terms, or what happens next.' },
                ]}
            />
        </DashboardPage>
    );
}
