import React, { useEffect, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, FactList, RecordList } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import WeatherCard from '@/Components/Fan/WeatherCard';
import { useTournament } from '@/Context/TournamentContext';
import { formatDay, formatMoney, moneyList, statusLabel } from '@/lib/utils';

// What the partner has done with the plan, in the fan's words.
const PLAN = {
    approved: { tone: 'approved', label: 'Confirmed by the partner' },
    modified: { tone: 'pending', label: 'The partner revised it' },
};

/** "3_star" → "3-star hotel", "standard" → "Standard". */
function accommodationLabel(level) {
    const star = String(level || '').match(/^(\d)_?star$/i);
    return star ? `${star[1]}-star hotel` : level ? statusLabel(level) : null;
}

const byCurrency = (rows, amount) => rows.reduce((sums, r) => {
    const currency = r.currency || 'USD';
    return { ...sums, [currency]: (sums[currency] || 0) + Number(amount(r) || 0) };
}, {});

/** The trip in this tournament: what is booked, the plan behind it, what is still to pay, the weather. */
export default function Journey({ paymentData, activeBudget, weather = undefined }) {
    const { tournament } = useTournament();
    const { bookings = [], paymentSchedules = [] } = paymentData;
    const [confirming, setConfirming] = useState(false);
    const plan = activeBudget;
    const canBook = ['approved', 'modified'].includes(plan?.partner_status);
    const live = bookings.filter((b) => b.status !== 'cancelled');
    const paid = byCurrency(live, (b) => b.amount_paid);
    const due = byCurrency(live, (b) => Math.max(0, b.total_amount - b.amount_paid));
    const some = (sums) => (Object.values(sums).some((v) => v > 0) ? moneyList(sums) : '—');
    const owed = paymentSchedules.filter((s) => s.status === 'pending');

    return (
        <FanLayout title="Journey">
            <DashboardPage
                hero={{ title: 'Journey', subtitle: `Your trip to ${tournament?.short_name || 'the tournament'}: bookings, plan and payments.`, breadcrumbs: [{ label: 'Journey' }] }}
                summary={<Figures items={[
                    { label: 'Bookings', value: live.length },
                    { label: 'Paid', value: some(paid) },
                    { label: 'Still to pay', value: some(due) },
                ]} />}
                toolbar={{ actions: [
                    { id: 'book', label: 'Confirm & book', icon: 'fa-check-circle', variant: 'primary', hidden: !canBook, onClick: () => setConfirming(true) },
                    { id: 'edit', label: 'Edit plan', icon: 'fa-edit', hidden: !plan, href: plan && route('fan.budget-calculator', { id: plan.id }, false) },
                    { id: 'new', label: 'New plan', icon: 'fa-plus', variant: canBook ? undefined : 'primary', href: route('fan.budget-calculator', {}, false) },
                ] }}
                sectionsTitle="Your trip"
                sections={[
                    {
                        id: 'bookings',
                        label: 'Bookings',
                        icon: 'fa-suitcase-rolling',
                        count: live.length,
                        render: () => (bookings.length ? (
                            <RecordList rows={bookings.map((b) => ({
                                id: b.id,
                                href: route('fan.bookings.show', b.id),
                                icon: b.status === 'confirmed' ? 'fa-check' : b.status === 'cancelled' ? 'fa-xmark' : 'fa-clock',
                                title: b.package_name,
                                text: <>{statusLabel(b.status)} · {formatMoney(b.amount_paid, b.currency || 'USD')} paid<Hold booking={b} /></>,
                                end: formatMoney(b.total_amount, b.currency || 'USD'),
                            }))} />
                        ) : (
                            <EmptyRecords icon="fa-suitcase-rolling" title="No bookings yet" body={plan ? 'Your plan becomes a booking once you accept the partner’s quote.' : 'Plan a trip, pick a package and book it here.'}>
                                <Link href={route('fan.budget-calculator')} className="tfe-btn tfe-btn--filled">Plan a trip</Link>
                            </EmptyRecords>
                        )),
                    },
                    {
                        id: 'plan',
                        label: 'Plan',
                        icon: 'fa-route',
                        render: () => (plan ? (
                            <DashboardSection title={plan.name || 'My plan'} note={<Pill tone={PLAN[plan.partner_status]?.tone || 'info'}>{PLAN[plan.partner_status]?.label || 'Waiting for the partner'}</Pill>}>
                                <FactList facts={[
                                    ['Estimate', formatMoney(plan.total_cost, plan.currency || 'USD')],
                                    ['Matches', `${plan.match_count || 0} ${Number(plan.match_count) === 1 ? 'match' : 'matches'}`],
                                    ['Stay', accommodationLabel(plan.accommodation_level)],
                                ]} />
                            </DashboardSection>
                        ) : (
                            <EmptyRecords icon="fa-route" title="No plan yet" body="Get an estimate in a few steps, then send it to a partner.">
                                <Link href={route('fan.budget-calculator')} className="tfe-btn tfe-btn--filled">Start a plan</Link>
                            </EmptyRecords>
                        )),
                    },
                    {
                        id: 'payments',
                        label: 'Payments due',
                        icon: 'fa-calendar-check',
                        count: owed.length,
                        render: () => (paymentSchedules.length ? (
                            <ul className="dash-records">
                                {paymentSchedules.map((s) => (
                                    <li key={s.id} className="dash-row">
                                        <span className="dash-stack">
                                            {s.description || `Payment ${s.payment_number}`}
                                            <small>Due {formatDay(s.due_date)} · {formatMoney(s.amount, s.currency || 'USD')}</small>
                                        </span>
                                        {s.status === 'pending'
                                            ? s.partner_pay_url && <a href={s.partner_pay_url} target="_blank" rel="noreferrer" className="tfe-btn tfe-btn--sm">Pay the partner</a>
                                            : <Pill tone="approved">Paid</Pill>}
                                    </li>
                                ))}
                            </ul>
                        ) : <EmptyRecords icon="fa-calendar-check" title="Nothing scheduled" body="Payments a partner spreads over time are listed here." />),
                    },
                    { id: 'weather', label: 'Weather & packing', icon: 'fa-cloud-sun', render: () => <WeatherCard weather={weather} tournamentName={tournament?.short_name || tournament?.name} /> },
                ]}
            />
            <ConfirmationDialog
                open={confirming}
                onOpenChange={setConfirming}
                title="Book this plan?"
                description="This turns your plan into a booking, held for you while you pay."
                onConfirm={() => router.post(route('fan.budget.confirm', plan.id), {}, { onSuccess: () => setConfirming(false) })}
                confirmText="Confirm & book"
            />
        </FanLayout>
    );
}

/** How long an unpaid booking is still held. The server releases it; this only counts down. */
function Hold({ booking }) {
    const held = booking.status === 'pending_payment' && booking.expires_at;
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!held) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(timer);
    }, [held]);
    if (!held) return null;
    const minutes = Math.floor((new Date(booking.expires_at) - now) / 60000);
    return <> · {minutes > 0 ? `held for ${Math.floor(minutes / 60)}h ${minutes % 60}m` : 'the hold has ended'}</>;
}
