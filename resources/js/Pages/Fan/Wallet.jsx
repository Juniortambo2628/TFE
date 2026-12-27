import React from 'react';
import { Link } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, Meter, RecordList } from '@/Components/Common/DashboardBlocks';
import { Figures } from '@/Components/Common/RecordsPage';
import { formatDateTime, formatMoney, moneyList } from '@/lib/utils';

const none = '—';

/** The fan's money at a glance. TFE holds none of it: savings are at the bank, payments went to partners. */
export default function Wallet({ saved = {}, target = {}, goals = [], financing = 0, payments = [] }) {
    return (
        <FanLayout title="Wallet">
            <DashboardPage
                hero={{ title: 'Wallet', subtitle: 'What you are saving, and what you have paid.', breadcrumbs: [{ label: 'Wallet' }] }}
                summary={<Figures items={[
                    { label: 'Saved', value: Object.keys(saved).length ? moneyList(saved) : none },
                    { label: 'Saving for', value: Object.keys(target).length ? moneyList(target) : none },
                    { label: 'Approved financing', value: financing ? formatMoney(financing) : none },
                ]} />}
                toolbar={{ actions: [
                    { id: 'goals', label: 'Savings goals', icon: 'fa-piggy-bank', variant: 'primary', href: route('fan.savings-goals', {}, false) },
                    { id: 'financing', label: 'Financing', icon: 'fa-hand-holding-usd', href: route('fan.loan-applications', {}, false) },
                ] }}
                card={{ title: 'Your money', description: 'TFE does not hold your money.' }}
            >
                <div className="dash-blocks">
                    <DashboardSection title="Savings goals" href={goals.length ? route('fan.savings-goals') : null} actionLabel="See all">
                        {goals.length ? (
                            <div className="dash-meters">
                                {goals.map((g) => (
                                    <Meter
                                        key={g.id}
                                        label={g.name}
                                        value={`${formatMoney(g.current_amount, g.currency)} of ${formatMoney(g.target_amount, g.currency)}`}
                                        percent={(g.current_amount / g.target_amount) * 100}
                                    />
                                ))}
                            </div>
                        ) : (
                            <p className="dash-note">
                                No goals yet. <Link href={route('fan.savings-goals')}>Set your first one</Link>.
                            </p>
                        )}
                    </DashboardSection>
                    <DashboardSection title="Payments" note="Trips and tickets paid for on TFE">
                        <RecordList
                            rows={payments.map((p) => ({
                                id: p.id,
                                href: p.href,
                                icon: p.method === 'mpesa' ? 'fa-mobile-alt' : 'fa-credit-card',
                                title: p.description,
                                text: `${formatDateTime(p.paid_at)} · ${p.reference}`,
                                end: formatMoney(p.amount, p.currency),
                            }))}
                            empty="You have not paid for anything on TFE yet."
                            emptyIcon="fa-receipt"
                        />
                    </DashboardSection>
                </div>
            </DashboardPage>
        </FanLayout>
    );
}
