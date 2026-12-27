import React from 'react';
import { Link } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, QuickActionTiles, RecordList } from '@/Components/Common/DashboardBlocks';
import { Figures } from '@/Components/Common/RecordsPage';
import PartnerCarousel from '@/Components/Common/PartnerCarousel';
import ActiveLoanTile from '@/Components/Fan/ActiveLoanTile';
import FanTutorial from '@/Components/Fan/FanTutorial';
import MatchCard from '@/Components/Fan/MatchCard';
import { useTournament } from '@/Context/TournamentContext';
import { formatDateTime, formatMoney, moneyList, statusLabel } from '@/lib/utils';

/** Where the fan's trip stands: the next step first, then what they open most and what happened lately. */
export default function Dashboard({ auth, nextAction = null, activeBudget, activeLoan = null, stats, recentPayments = [], activities = [], suggestedMatches = [], isConcluded = false, nextActiveTournament = null }) {
    const { tournament, switchTournament } = useTournament();
    const name = tournament?.short_name || tournament?.name || 'the tournament';
    const paid = stats.paid_by_currency || {};

    // Four stops, not twenty-five (Sprint 66): the few things that move a
    // trip forward. The sidebar labels explain the rest.
    const tour = [
        { target: 'fan-next-step', title: 'Welcome', content: `This is your home for ${name}. The top of this card always shows the one thing to do next.` },
        { target: 'qa-budget', title: 'Plan a trip', content: 'Get an estimate and the partner packages that fit, and book in a few taps.' },
        { target: 'sidebar-item-my-itineraries', title: 'Your plans', content: 'Saved plans and partner quotes live here. Accept a quote and pay in one step.' },
        { target: 'header-notifications-btn', title: 'Updates', content: 'Quotes, payments and booking reminders arrive here.' },
    ];

    return (
        <FanLayout title="Dashboard">
            <FanTutorial steps={tour} />
            <DashboardPage
                hero={{
                    title: `Welcome back, ${auth.user.name.split(' ')[0]}`,
                    subtitle: isConcluded ? `${name} is over. Here is how yours went.` : `Your trip to ${name} at a glance.`,
                }}
                summary={<Figures items={[
                    { label: 'Planned', value: activeBudget ? formatMoney(activeBudget.total_cost, activeBudget.currency || 'USD') : '—', hint: activeBudget && statusLabel(activeBudget.partner_status || 'pending') },
                    { label: 'Paid', value: Object.keys(paid).length ? moneyList(paid) : '—' },
                    { label: 'Bookings', value: stats.bookings },
                    { label: 'Tribes', value: stats.joined_tribes_count || 0 },
                ]} />}
                toolbar={{ actions: [
                    { id: 'plan', label: 'Plan a trip', icon: 'fa-calculator', variant: 'primary', hidden: isConcluded, href: route('fan.budget-calculator', {}, false) },
                    { id: 'journey', label: 'Journey', icon: 'fa-route', href: route('fan.journey', {}, false) },
                ] }}
                card={{ title: 'Your trip' }}
            >
                <div className="dash-blocks">
                    <div id="fan-next-step">
                        {isConcluded && nextActiveTournament ? (
                            <Next icon="fa-trophy" title={`${nextActiveTournament.name} is next`} text="Switch to it and start planning.">
                                <button type="button" className="tfe-btn tfe-btn--filled" onClick={() => switchTournament(nextActiveTournament.id, '/fan/dashboard')}>
                                    Switch to {nextActiveTournament.short_name || nextActiveTournament.name}
                                </button>
                            </Next>
                        ) : nextAction && <NextStep action={nextAction} />}
                    </div>

                    {activeLoan && <ActiveLoanTile loan={activeLoan} />}

                    <DashboardSection title="Open">
                        <QuickActionTiles actions={[
                            ...(isConcluded ? [] : [{ id: 'qa-budget', label: 'Budget calculator', description: 'Plan and price a trip', icon: 'fa-calculator', href: route('fan.budget-calculator') }]),
                            { label: 'Tickets', description: 'Seats for matchday', icon: 'fa-ticket-alt', href: route('fan.tickets.index') },
                            { label: 'Wallet', description: 'Savings and payments', icon: 'fa-wallet', href: route('fan.wallet') },
                            ...(isConcluded ? [] : [
                                { label: 'Predict & win', description: 'Call the scores', icon: 'fa-futbol', href: route('fan.predict-win') },
                                { label: 'Events', description: 'Watch parties and meetups', icon: 'fa-calendar', href: route('fan.events') },
                            ]),
                            { label: 'Store', description: 'Fan gear', icon: 'fa-tshirt', href: route('fan.store') },
                        ]} />
                    </DashboardSection>

                    <div className="dash-blocks__pair">
                        <DashboardSection title="Activity" href={activities.length ? route('fan.activities') : null} actionLabel="See all">
                            <RecordList
                                rows={activities.map((a) => ({ id: a.id, href: a.href, icon: 'fa-suitcase', title: a.title, text: `${a.description} · ${a.date}`, end: formatMoney(a.amount, a.currency) }))}
                                empty="Bookings show up here."
                                emptyIcon="fa-clock"
                            />
                        </DashboardSection>
                        <DashboardSection title="Payments" href={recentPayments.length ? route('fan.wallet') : null} actionLabel="See all">
                            <RecordList
                                rows={recentPayments.map((p) => ({ id: p.id, href: p.href, icon: p.method === 'mpesa' ? 'fa-mobile-alt' : 'fa-credit-card', title: p.description || 'Payment', text: `${formatDateTime(p.paid_at)} · ${p.reference}`, end: formatMoney(p.amount, p.currency) }))}
                                empty="What you pay on TFE shows up here."
                                emptyIcon="fa-receipt"
                            />
                        </DashboardSection>
                    </div>

                    {suggestedMatches.length > 0 && (
                        <DashboardSection title={`${auth.user.team_support}’s matches`} href={route('fan.match-schedule')} actionLabel="All matches">
                            <div className="suggested-matches-grid">
                                {suggestedMatches.map((m) => <MatchCard key={m.id} match={m} mode="suggested" showAction />)}
                            </div>
                        </DashboardSection>
                    )}

                    <PartnerCarousel />
                </div>
            </DashboardPage>
        </FanLayout>
    );
}

function Next({ icon, title, text, children }) {
    return (
        <div className="dash-next">
            <i className={`fas ${icon}`} aria-hidden="true" />
            <div className="dash-next__words">
                <strong>{title}</strong>
                {text && <span>{text}</span>}
            </div>
            {children}
        </div>
    );
}

/** The one thing to do next: NextStep::forFan's, so there is one rule for it. */
function NextStep({ action }) {
    const icon = { pay: 'fa-lock', accept: 'fa-check-circle', wait: 'fa-hourglass-half', plan: 'fa-plane' }[action.kind] || 'fa-arrow-right';
    const hours = action.expires_at ? Math.max(0, Math.round((new Date(action.expires_at) - Date.now()) / 36e5)) : null;
    const text = [action.amount && formatMoney(action.amount, action.currency), hours !== null && (hours < 1 ? 'held for less than an hour' : `held for ${hours}h more`)].filter(Boolean).join(' · ');
    return (
        <Next icon={icon} title={action.title} text={text}>
            <Link href={action.href} className={`tfe-btn${action.kind === 'wait' ? '' : ' tfe-btn--filled'}`}>{action.cta}</Link>
        </Next>
    );
}
