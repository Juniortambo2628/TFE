import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import AccentCard from '@/Components/Common/AccentCard';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import PoweredByBadge from '@/Components/Common/PoweredByBadge';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import StepFlow from '@/Components/Common/StepFlow';
import RequestFinancingWizard from '@/Components/Fan/RequestFinancingWizard';
import { useTournament } from '@/Context/TournamentContext';
import { formatDate, formatMoney, statusLabel } from '@/lib/utils';

const STAGES = ['PENDING', 'APPROVED', 'DISBURSED'];
const TONE = { PENDING: 'pending', APPROVED: 'approved', DISBURSED: 'approved', REJECTED: 'rejected' };

/** What the fan has asked a finance partner for, and the packages those partners offer. */
export default function LoanApplications({ loans = [], financePartners = [], offerings = [], savedBudgets = [], stats = {} }) {
    const { tournament } = useTournament();
    const [asking, setAsking] = useState(false);
    const [withdrawing, setWithdrawing] = useState(null);
    const [busy, setBusy] = useState(false);
    const hasPartners = financePartners.length > 0;
    const hasBudgets = savedBudgets.length > 0;

    return (
        <FanLayout title="Financing">
            <DashboardPage
                hero={{ title: 'My financing', subtitle: 'Spread the cost of your trip with a finance partner.', breadcrumbs: [{ label: 'Wallet', href: route('fan.wallet', {}, false) }, { label: 'Financing' }] }}
                summary={<Figures items={[
                    { label: 'Applications', value: stats.total ?? 0, hint: stats.pending ? `${stats.pending} pending` : undefined },
                    { label: 'Approved', value: formatMoney(stats.approved_amount ?? 0, 'USD') },
                    { label: 'Paid out', value: formatMoney(stats.disbursed_amount ?? 0, 'USD') },
                ]} />}
                toolbar={{ actions: [
                    hasBudgets
                        ? { id: 'request', label: 'Request financing', icon: 'fa-file-signature', variant: 'primary', disabled: !hasPartners, onClick: () => setAsking(true) }
                        : { id: 'budget', label: 'Build a budget', icon: 'fa-calculator', variant: 'primary', href: route('fan.budget-calculator', {}, false) },
                ] }}
                sectionsTitle="Financing"
                sections={[
                    {
                        id: 'applications',
                        label: 'My applications',
                        icon: 'fa-list-check',
                        count: loans.length,
                        render: () => (loans.length ? (
                            <div className="dash-loans">{loans.map((loan) => <Loan key={loan.id} loan={loan} onWithdraw={() => setWithdrawing(loan)} />)}</div>
                        ) : (
                            <EmptyRecords
                                icon="fa-file-invoice-dollar"
                                title="No applications yet"
                                body={!hasPartners ? 'There is no finance partner for this tournament yet.'
                                    : hasBudgets ? 'Send your first request from the toolbar. The partner answers here.'
                                        : 'Save a budget first, then ask for financing against it.'}
                            />
                        )),
                    },
                    {
                        id: 'packages',
                        label: 'Financing packages',
                        icon: 'fa-hand-holding-usd',
                        count: offerings.length,
                        render: () => (offerings.length ? (
                            <div className="dash-cards">
                                {offerings.map((o) => (
                                    <AccentCard
                                        key={o.id}
                                        LinkComponent={Link}
                                        href={route('fan.packages.show', o.id)}
                                        accent={o.publisher?.theme_accent || '#0072CE'}
                                        cover={o.hero_image || undefined}
                                        artwork={o.hero_image ? undefined : { icon: 'fas fa-hand-holding-usd' }}
                                        title={o.name}
                                        desc={o.description}
                                        eyebrow={o.publisher?.display_name}
                                        meta={[{ label: 'From', value: formatMoney(o.base_price, o.currency || 'USD') }]}
                                        cta={{ label: o.is_sold_out ? 'Sold out' : 'View details' }}
                                    />
                                ))}
                            </div>
                        ) : <EmptyRecords icon="fa-hand-holding-usd" title="No packages yet" body={hasPartners ? 'You can still ask a finance partner for terms on your own budget.' : 'Banks and lenders show here once they publish for this tournament.'} />),
                    },
                ]}
            />

            <RequestFinancingWizard open={asking} onClose={() => setAsking(false)} budgets={savedBudgets} partners={financePartners} tournament={tournament} />
            <ConfirmationDialog
                open={!!withdrawing}
                onOpenChange={(open) => { if (!open) setWithdrawing(null); }}
                title="Withdraw this application?"
                description="The finance partner will no longer see it. To ask again, you send a new request."
                confirmText="Withdraw"
                cancelText="Keep it"
                variant="destructive"
                onConfirm={() => router.delete(route('fan.loan-applications.destroy', withdrawing.id), {
                    preserveScroll: true,
                    onStart: () => setBusy(true),
                    onFinish: () => { setBusy(false); setWithdrawing(null); },
                })}
                isLoading={busy}
            />
        </FanLayout>
    );
}

/** One application: how far it is, and what it was for. Loans are in USD; the plan behind one is in its own currency. */
function Loan({ loan, onWithdraw }) {
    const plan = loan.budget;
    return (
        <article className="dash-loan">
            <header>
                <div className="dash-stack">
                    <strong>{formatMoney(loan.amount, 'USD')}</strong>
                    <small>{loan.reference_id}</small>
                </div>
                <Pill tone={TONE[loan.status] || 'info'}>{statusLabel(loan.status.toLowerCase())}</Pill>
                {loan.status === 'PENDING' && <button type="button" className="tfe-btn tfe-btn--sm" onClick={onWithdraw}>Withdraw</button>}
            </header>
            {loan.status !== 'REJECTED' && (
                <StepFlow
                    variant="inline"
                    cursor={STAGES.indexOf(loan.status) + 1}
                    steps={[{ key: 'sent', title: 'Sent' }, { key: 'approved', title: 'Approved' }, { key: 'paid', title: 'Paid out' }]}
                />
            )}
            <FactList facts={[
                ['For', loan.purpose],
                ['Plan', plan && `${plan.reference_id} · ${formatMoney(plan.total_cost, plan.currency || 'USD')}${plan.nights ? ` · ${plan.nights} nights` : ''}`],
                ['Interest', loan.interest_rate != null ? `${Number(loan.interest_rate).toFixed(2)}%` : null],
                ['Applied', formatDate(loan.created_at)],
                ['Notes', loan.notes],
                ['With', loan.partner && <PoweredByBadge publisher={loan.partner} variant="chip" />],
            ]} />
        </article>
    );
}
