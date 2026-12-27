import React, { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList, Meter, RecordList } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords } from '@/Components/Common/RecordsPage';
import { FieldGrid } from '@/Components/Common/FormFields';
import { formatDate, formatDateTime, formatMoney } from '@/lib/utils';
import { savingsProgress } from '@/lib/savings';

const FORM = 'deposit-form';

/**
 * A fan's trip savings account at their bank (Sprint 67, prototype).
 *
 * Every number on this page was fetched from the bank on THIS request, behind
 * a fresh password check, and is not stored by TFE. "From … at" says when.
 */
export default function BankSavings({ link, goal, available, balances = {}, asOf, transactions = [], currencies = [] }) {
    const [disconnecting, setDisconnecting] = useState(false);
    const deposit = useForm({ amount: '', currency: goal?.currency && currencies.includes(goal.currency) ? goal.currency : (currencies[0] || 'USD') });
    const page = {
        hero: {
            title: goal ? `Saving for ${goal.name}` : 'Trip savings',
            subtitle: `Your account at ${link.bank}. TFE shows it; the bank holds it.`,
            breadcrumbs: [{ label: 'Savings goals', href: route('fan.savings-goals', {}, false) }, { label: link.bank }],
        },
        toolbar: { actions: [{ id: 'disconnect', label: 'Disconnect from TFE', icon: 'fa-link-slash', onClick: () => setDisconnecting(true) }] },
    };

    return (
        <FanLayout title="Trip savings">
            {available ? (
                <DashboardPage
                    {...page}
                    sectionsTitle="Account"
                    sections={[
                        {
                            id: 'saved',
                            label: 'Saved',
                            icon: 'fa-piggy-bank',
                            description: asOf ? `From ${link.bank}, ${formatDateTime(asOf)}. Not stored by TFE.` : null,
                            render: () => <Saved link={link} goal={goal} balances={balances} />,
                        },
                        {
                            id: 'add',
                            label: 'Add money',
                            icon: 'fa-mobile-alt',
                            description: 'The money goes straight to the bank.',
                            render: () => (
                                <form id={FORM} onSubmit={(e) => { e.preventDefault(); deposit.post(route('fan.bank-savings.deposit', link.id)); }}>
                                    <FieldGrid form={deposit} prefix="dep" fields={[
                                        { name: 'amount', label: 'Amount', type: 'number', min: 1, step: 'any', required: true },
                                        { name: 'currency', label: 'Currency', type: 'select', options: currencies.map((c) => ({ value: c, label: c })) },
                                    ]} />
                                </form>
                            ),
                            footer: (
                                <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={deposit.processing || !deposit.data.amount}>
                                    Deposit with {link.bank}
                                </button>
                            ),
                        },
                        {
                            id: 'history',
                            label: 'History',
                            icon: 'fa-receipt',
                            count: transactions.length,
                            description: 'From the bank. Not stored by TFE.',
                            render: () => (
                                <RecordList
                                    rows={transactions.map((t) => ({
                                        id: t.reference,
                                        icon: t.amount < 0 ? 'fa-arrow-up' : 'fa-arrow-down',
                                        title: t.description,
                                        text: formatDate(t.occurred_at),
                                        end: `${t.amount < 0 ? '−' : '+'}${formatMoney(Math.abs(t.amount), t.currency)}`,
                                    }))}
                                    empty="No transactions yet."
                                    emptyIcon="fa-receipt"
                                />
                            ),
                        },
                        {
                            id: 'connection',
                            label: 'Connection',
                            icon: 'fa-link',
                            render: () => (
                                <FactList facts={[
                                    ['Bank', link.bank],
                                    ['Connected', formatDate(link.consented_at)],
                                    ['What TFE may do', `Show your balance and history, start deposits, and ask ${link.bank} to pay a partner when you authorise it.`],
                                ]} />
                            ),
                        },
                    ]}
                />
            ) : (
                <DashboardPage {...page} card={{ title: link.bank }}>
                    <EmptyRecords
                        icon="fa-university"
                        title={`${link.bank} is not responding right now`}
                        body="Your money is safe at the bank. TFE just cannot show it this minute. Try again shortly."
                    />
                </DashboardPage>
            )}
            <ConfirmationDialog
                open={disconnecting}
                onOpenChange={setDisconnecting}
                title="Disconnect this account?"
                description={`TFE will stop showing this account. The account and your money stay at ${link.bank}. Contact them to close it.`}
                confirmText="Disconnect"
                onConfirm={() => router.delete(route('fan.bank-savings.disconnect', link.id))}
            />
        </FanLayout>
    );
}

function Saved({ link, goal, balances }) {
    const progress = savingsProgress({ balances, goal });
    const others = progress && Object.keys(balances).some((c) => c !== progress.currency && balances[c] > 0);
    if (!Object.keys(balances).length) {
        return <EmptyRecords icon="fa-piggy-bank" title="Nothing saved yet" body="Make your first deposit under Add money." />;
    }
    return (
        <>
            {progress && (
                <Meter
                    label={`${formatMoney(progress.saved, progress.currency)} of ${formatMoney(progress.target, progress.currency)}`}
                    percent={progress.pct}
                />
            )}
            {progress && progress.perMonth !== null && (
                <p className="dash-note">Save about {formatMoney(progress.perMonth, progress.currency)} a month to reach it by {goal.target_date}.</p>
            )}
            <FactList facts={Object.entries(balances).map(([currency, amount]) => [currency, formatMoney(amount, currency)])} />
            {others && (
                <p className="dash-note">
                    Only {progress.currency} counts toward this goal here. Savings in other currencies are still yours:
                    {' '}{link.bank} converts them at its own rate when it pays a partner.
                </p>
            )}
        </>
    );
}
