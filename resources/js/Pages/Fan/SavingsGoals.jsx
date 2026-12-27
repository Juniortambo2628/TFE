import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import TfeModal from '@/Components/Common/TfeModal';
import { FieldGrid } from '@/Components/Common/FormFields';
import { Meter } from '@/Components/Common/DashboardBlocks';
import RecordsPage, { NameCell } from '@/Components/Common/RecordsPage';
import BankConnectDialog from '@/Components/Fan/BankConnectDialog';
import useUndoableRemoval from '@/hooks/useUndoableRemoval';
import { SUPPORTED_CURRENCIES } from '@/Data/BudgetPricingData';
import { formatDay, formatMoney, moneyList } from '@/lib/utils';

const FORM = 'savings-goal-form';

/** Sums per currency: a USD goal and a KES goal are never one figure. */
const sumBy = (goals, key) => goals.reduce((sums, g) => {
    const currency = g.currency || 'USD';
    return { ...sums, [currency]: (sums[currency] || 0) + Number(g[key] || 0) };
}, {});

/** What the fan is saving for, each goal in its own currency, with an account at the bank behind it if they want one. */
export default function SavingsGoals({ goals: allGoals = [], bankLinks = {}, bank = null }) {
    const { isHidden, remove } = useUndoableRemoval();
    const goals = allGoals.filter((g) => !isHidden(g.id));
    const [connectFor, setConnectFor] = useState(null);
    const [adding, setAdding] = useState(false);
    const linkOf = (g) => (bankLinks[g.id]?.status === 'active' ? bankLinks[g.id] : null);

    return (
        <FanLayout title="Savings goals">
            <RecordsPage
                hero={{
                    title: 'Savings goals',
                    subtitle: 'What you are saving for, and how far along you are.',
                    breadcrumbs: [{ label: 'Wallet', href: route('fan.wallet', {}, false) }, { label: 'Savings goals' }],
                }}
                figures={goals.length > 0 && [
                    { label: 'Saved', value: moneyList(sumBy(goals, 'current_amount')) },
                    { label: 'Saving for', value: moneyList(sumBy(goals, 'target_amount')) },
                    { label: 'Goals', value: goals.length },
                ]}
                label="Savings goals"
                rows={goals}
                columns={[
                    { id: 'name', label: 'Goal', primary: true, render: (g) => <NameCell name={g.name} sub={linkOf(g) ? `Saving with ${bank?.label}` : g.target_date ? `By ${formatDay(g.target_date)}` : 'No date set'} icon="fa-piggy-bank" /> },
                    { id: 'progress', label: 'Progress', phone: true, render: (g) => <Meter label={formatMoney(g.current_amount, g.currency || 'USD')} percent={(g.current_amount / g.target_amount) * 100} /> },
                    { id: 'target', label: 'Target', width: '9rem', align: 'right', render: (g) => formatMoney(g.target_amount, g.currency || 'USD') },
                ]}
                record={(g) => ({
                    label: g.name,
                    actions: [
                        { id: 'account', label: 'Open bank account', icon: 'fa-university', variant: 'primary', hidden: !linkOf(g), href: linkOf(g) && route('fan.bank-savings.show', linkOf(g).id, false) },
                        { id: 'connect', label: 'Save in a bank account', icon: 'fa-university', variant: 'primary', hidden: !!linkOf(g) || !bank, onClick: () => setConnectFor(g) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => remove(g.id, { message: `"${g.name}" deleted`, url: route('fan.savings-goals.destroy', g.id) }) },
                    ],
                })}
                actions={[{ id: 'new', label: 'New goal', icon: 'fa-plus', variant: 'primary', onClick: () => setAdding(true) }]}
                empty={{ icon: 'fa-piggy-bank', title: 'No goals yet', body: 'Add one from the toolbar: a name, an amount and, if you like, a date.' }}
            >
                {adding && <GoalDialog onClose={() => setAdding(false)} />}
                {connectFor && <BankConnectDialog key={connectFor.id} goal={connectFor} bank={bank} onClose={() => setConnectFor(null)} />}
            </RecordsPage>
        </FanLayout>
    );
}

function GoalDialog({ onClose }) {
    const form = useForm({ name: '', target_amount: '', currency: 'USD', target_date: '' });
    return (
        <TfeModal
            open
            onClose={onClose}
            label="Savings goal"
            title="New goal"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={form.processing}>
                        {form.processing ? 'Adding…' : 'Add goal'}
                    </button>
                </>
            )}
        >
            <form id={FORM} onSubmit={(e) => { e.preventDefault(); form.post(route('fan.savings-goals.store'), { preserveScroll: true, onSuccess: onClose }); }}>
                <FieldGrid form={form} prefix="goal" fields={[
                    { name: 'name', label: 'Goal', required: true, placeholder: 'Final tickets', wide: true },
                    { name: 'target_amount', label: 'Amount', type: 'number', min: 1000, required: true, help: 'At least 1,000.' },
                    { name: 'currency', label: 'Currency', type: 'select', options: SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: c.code })) },
                    { name: 'target_date', label: 'By (optional)', type: 'date' },
                ]} />
            </form>
        </TfeModal>
    );
}
