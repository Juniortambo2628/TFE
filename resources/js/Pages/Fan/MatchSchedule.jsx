import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import MatchCard from '@/Components/Fan/MatchCard';
import TripPlannerDialog from '@/Components/Common/TripPlannerDialog';
import { useTournament } from '@/Context/TournamentContext';
import { openTripPlanner } from '@/lib/tripPlanner';
import { matchTripFrom, MATCH_TRIP_NIGHTS } from '@/lib/tripEstimate';
import { formatDay, formatMoney } from '@/lib/utils';
import '../../../css/fan/fan-pages.css';

const GROUP_STAGE = 'Group Stage';
const plural = (n) => `${n} ${n === 1 ? 'match' : 'matches'}`;

/** Every match by day. The stage and the group are in the side panel, the teams in the search. */
export default function MatchSchedule({ allFixtures = [], groups = [], teams = [], userFavorites = [], isConcluded = false, pricing = {}, hosts = [] }) {
    const { tournament } = useTournament();
    const [show, setShow] = useState('all');
    const [search, setSearch] = useState('');
    const [favorites, setFavorites] = useState(userFavorites);

    const q = search.trim().toLowerCase();
    const inView = (m, view) => {
        if (view === 'all') return true;
        if (view === 'saved') return favorites.includes(m.id);
        if (view === 'knockout') return m.stage !== GROUP_STAGE;
        return m.stage === GROUP_STAGE && (view === 'groups' || m.group === view.slice(6));
    };
    const matches = allFixtures.filter((m) => inView(m, show)
        && (!q || `${m.homeTeam} ${m.awayTeam} ${m.venue || ''}`.toLowerCase().includes(q)));
    const byDay = Object.entries(matches.reduce((days, m) => ({ ...days, [m.date]: [...(days[m.date] || []), m] }), {}))
        .sort(([a], [b]) => (a < b ? -1 : 1));
    const item = (id, label, icon, group) => ({ id, label, icon, group, count: allFixtures.filter((m) => inView(m, id)).length });

    const toggleFavorite = (id) => {
        setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
        router.post(route('fan.match-schedule.favorite', id), {}, { preserveScroll: true, preserveState: true });
    };

    // Price a match where the fan is looking at it (Sprint 69): a short trip
    // around this one fixture, from the planner's own engine. Only for
    // matches still to be played.
    const planFor = (match) => {
        if (isConcluded || match.status === 'completed') return null;
        const from = matchTripFrom(pricing, match, { hosts });
        return from ? {
            label: `${MATCH_TRIP_NIGHTS}-night trip from ${formatMoney(from)}`,
            onPlan: (m) => openTripPlanner({ tournamentId: tournament?.id, matchId: m.id }),
        } : null;
    };

    return (
        <FanLayout title="Match schedule">
            <DashboardPage
                hero={{
                    title: isConcluded ? 'Results' : 'Match schedule',
                    subtitle: [tournament?.name, tournament?.start_date && tournament?.end_date
                        && `${formatDay(tournament.start_date, { year: undefined })} to ${formatDay(tournament.end_date)}`].filter(Boolean).join(' · '),
                    breadcrumbs: [{ label: isConcluded ? 'Results' : 'Match schedule' }],
                }}
                summary={<Figures items={[
                    { label: 'Matches', value: allFixtures.length },
                    { label: 'Teams', value: teams.length },
                    { label: 'Stadiums', value: new Set(allFixtures.map((m) => m.venue).filter(Boolean)).size },
                    { label: 'Saved', value: favorites.length },
                ]} />}
                toolbar={{
                    search: { value: search, onChange: setSearch, placeholder: 'Search teams and stadiums' },
                    actions: [{ id: 'plan', label: 'Plan a trip', icon: 'fa-plane', variant: 'primary', hidden: isConcluded, onClick: () => openTripPlanner({ tournamentId: tournament?.id }) }],
                }}
                panel={{
                    id: 'schedule',
                    title: 'Matches',
                    icon: 'fa-calendar-alt',
                    items: [
                        item('all', 'All matches', 'fa-list'),
                        item('saved', 'Saved', 'fa-star'),
                        item('groups', 'Group stage', 'fa-layer-group', 'Stage'),
                        item('knockout', 'Knockout rounds', 'fa-trophy', 'Stage'),
                        ...groups.map((g) => item(`group-${g}`, `Group ${g}`, 'fa-users', 'Group')),
                    ],
                    activeId: show,
                    onChange: setShow,
                }}
                card={{ description: plural(matches.length) }}
            >
                {byDay.length === 0 ? (
                    <EmptyRecords
                        icon="fa-calendar-times"
                        title={allFixtures.length ? 'Nothing matches' : 'No matches yet'}
                        body={allFixtures.length ? 'Pick “All matches”, or clear the search.' : 'The schedule for this tournament has not been published.'}
                    />
                ) : (
                    <div className="dash-blocks matches-schedule">
                        {byDay.map(([day, list]) => (
                            <DashboardSection key={day} title={formatDay(day, { weekday: 'long', month: 'long' })} note={plural(list.length)}>
                                <div className="matches-grid">
                                    {list.map((m) => (
                                        <MatchCard key={m.id} match={m} isFavorite={favorites.includes(m.id)} onToggleFavorite={toggleFavorite} mode="schedule" plan={planFor(m)} />
                                    ))}
                                </div>
                            </DashboardSection>
                        ))}
                    </div>
                )}
            </DashboardPage>
            <TripPlannerDialog />
        </FanLayout>
    );
}
