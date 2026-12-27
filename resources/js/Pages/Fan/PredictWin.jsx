import React, { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid } from '@/Components/Common/FormFields';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import { assetPath } from '@/lib/assets';
import { formatDay, formatMoney, formatNumber } from '@/lib/utils';
import '../../../css/betting-strip.css';

const FORM = 'prediction-form';

export default function PredictWin({ upcomingMatches, userStats, leaderboard, prizes, bettingOffers = [] }) {
    const [match, setMatch] = useState(null);

    return (
        <FanLayout title="Predict and win">
            <DashboardPage
                hero={{ title: 'Predict and win', subtitle: 'Call the score of a match and earn points.', breadcrumbs: [{ label: 'Community' }, { label: 'Predict' }] }}
                summary={<Figures items={[
                    { label: 'Predictions', value: userStats.total_predictions },
                    { label: 'Correct', value: userStats.correct_predictions || 0, hint: `${userStats.accuracy}%` },
                    { label: 'Points', value: userStats.points },
                    { label: 'Rank', value: userStats.rank === '-' ? '—' : `#${userStats.rank}` },
                ]} />}
                toolbar={{ actions: [{ id: 'schedule', label: 'Match schedule', icon: 'fa-calendar-days', href: route('fan.match-schedule', {}, false) }] }}
                sectionsTitle="Predict"
                sections={[
                    {
                        id: 'matches',
                        label: 'Matches',
                        icon: 'fa-futbol',
                        description: 'Pick a match to call its score.',
                        render: () => (upcomingMatches.length ? (
                            <div className="predict-list">
                                {upcomingMatches.map((m) => (
                                    <button key={m.id} type="button" className="predict-match" onClick={() => setMatch(m)}>
                                        <span className="predict-match__top"><span>{m.stage}</span><span>{formatDay(m.date)}</span></span>
                                        <span className="predict-match__teams"><strong>{m.home_team}</strong><span>vs</span><strong>{m.away_team}</strong></span>
                                        <span className="predict-match__venue">{m.venue}</span>
                                    </button>
                                ))}
                            </div>
                        ) : <EmptyRecords icon="fa-futbol" title="No matches to call yet" body="They open here once the schedule is confirmed." />),
                    },
                    {
                        id: 'leaderboard',
                        label: 'Leaderboard',
                        icon: 'fa-trophy',
                        render: () => (leaderboard.length ? (
                            <ol className="tfe-leaderboard">
                                {leaderboard.map((e) => (
                                    <li key={e.rank} className="tfe-leaderboard__row">
                                        <span className="tfe-rank" data-medal={e.rank <= 3 ? e.rank : undefined}>{e.rank}</span>
                                        <span className="tfe-leaderboard__name">{e.name}</span>
                                        <span className="tfe-leaderboard__score"><strong>{e.points}</strong><small>pts · {e.correct} correct</small></span>
                                    </li>
                                ))}
                            </ol>
                        ) : <EmptyRecords icon="fa-trophy" title="No standings yet" body="Nobody has scored a point in this tournament so far." />),
                    },
                    {
                        id: 'prizes',
                        label: 'Prizes',
                        icon: 'fa-gift',
                        render: () => (prizes.length ? (
                            <div className="tfe-prize-grid">
                                {prizes.map((p, i) => (
                                    <article key={p.position} className="tfe-prize" data-medal={i + 1}>
                                        <span className="tfe-rank tfe-rank--lg" data-medal={i + 1}><i className="fas fa-medal" aria-hidden="true" /></span>
                                        <h3 className="tfe-prize__title">{p.position} place</h3>
                                        <p className="tfe-prize__body">{p.prize}</p>
                                        <span className="tfe-pill tfe-pill--upcoming">{p.value}</span>
                                    </article>
                                ))}
                            </div>
                        ) : <EmptyRecords icon="fa-gift" title="Prizes not announced yet" body="Points you earn now still count." />),
                    },
                    bettingOffers.length > 0 && {
                        id: 'offers',
                        label: 'Partner offers',
                        icon: 'fa-tags',
                        description: '18+ only. Gamble responsibly.',
                        render: () => <div className="betting-strip__grid">{bettingOffers.map((o) => <BettingOffer key={o.id} offer={o} />)}</div>,
                    },
                ].filter(Boolean)}
            />
            {match && <PredictionDialog key={match.id} match={match} onClose={() => setMatch(null)} />}
        </FanLayout>
    );
}

function PredictionDialog({ match, onClose }) {
    const form = useForm({ match_id: match.id, home_score: 0, away_score: 0 });
    return (
        <TfeModal
            open
            fit
            onClose={onClose}
            label={match.stage}
            title="Your prediction"
            heading={`${match.home_team} vs ${match.away_team}`}
            subheading={[match.date, match.venue].filter(Boolean).join(' · ')}
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={form.processing}>{form.processing ? 'Sending…' : 'Submit prediction'}</button>
                </>
            )}
        >
            <form id={FORM} onSubmit={(e) => { e.preventDefault(); form.post(route('fan.predict-win.predict'), { preserveScroll: true, onSuccess: onClose }); }}>
                <FieldGrid form={form} prefix="predict" fields={[
                    { name: 'home_score', label: match.home_team, type: 'number', min: 0, required: true },
                    { name: 'away_score', label: match.away_team, type: 'number', min: 0, required: true },
                ]} />
            </form>
        </TfeModal>
    );
}

function BettingOffer({ offer }) {
    const partner = offer.partner;
    const left = Math.max(0, (offer.capacity || 0) - (offer.sold_count || 0));
    return (
        <article className="betting-card" style={{ '--betting-accent': partner?.theme_accent || '#16a34a' }}>
            {offer.hero_image && <div className="betting-card__cover" style={{ backgroundImage: `url(${assetPath(offer.hero_image)})` }} />}
            <div className="betting-card__body">
                <div className="betting-card__partner">
                    <span className="betting-card__dot" />
                    <span>{partner?.display_name || 'Betting partner'}</span>
                    {partner?.verified && <i className="fas fa-check-circle" title="Verified partner" />}
                </div>
                <h3 className="betting-card__title">{offer.name}</h3>
                <p className="betting-card__desc">{offer.description}</p>
                <div className="betting-card__foot">
                    <div className="betting-card__price"><span>from</span><strong>{formatMoney(offer.base_price, offer.currency)}</strong></div>
                    {left > 0 && <span className="betting-card__stock">{formatNumber(left)} left</span>}
                </div>
                {partner?.slug && <Link href={`/partners/${partner.slug}`} className="tfe-btn tfe-btn--sm betting-card__cta">See {partner.display_name}</Link>}
                <p className="betting-card__legal">18+ only. Gamble responsibly. Terms apply.</p>
            </div>
        </article>
    );
}
