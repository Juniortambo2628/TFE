import React from 'react';
import { usePage } from '@inertiajs/react';
import { Chip, PillLink } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import TournamentSwitcher from '@/Components/Common/TournamentSwitcher';
import { Empty, Grid, Section, to } from '@/Components/Public/Blocks';
import ListingCard from '@/Components/Public/ListingCard';
import { Highlights, TeamsGrid } from '@/Components/Public/TournamentPieces';
import { priceFact } from '@/Components/Public/PartnerHubPieces';
import { fill } from '@/lib/landingV2';
import { formatDateRange } from '@/lib/schedule';
import { plannerPath } from '@/lib/siteKit';

const ORGANIZER = { wc_2026: 'FIFA', euro_2024: 'UEFA', afcon_2027: 'CAF' };

/**
 * /tournaments/{slug}: one that is coming leads to its trips; one that is
 * over is a recap, with a way on to the next. Words: `pages.tournament`.
 */
export default function TournamentShow({ tournament: t = {}, listings = [], upcoming }) {
    const { v2Pages, assetUrl } = usePage().props;
    const copy = v2Pages.tournament;
    const name = t.short_name || t.name;
    const accent = t.color_accent || '#dc143c';
    const isPast = t.status === 'concluded';
    const status = isPast ? 'Concluded' : (t.status === 'ongoing' ? 'Live now' : 'Upcoming');
    const dates = t.start_date ? formatDateRange(t.start_date, t.end_date) : null;
    const plan = plannerPath({ tournament: t.id });
    const next = upcoming && `/tournaments/${upcoming.slug}`;

    const facts = [
        { label: 'Teams', value: t.num_teams || t.facts?.teams },
        { label: 'Matches', value: t.matches_played },
        isPast ? { label: 'Goals', value: t.total_goals } : { label: 'Host nations', value: (t.hosts || []).length },
    ].filter((f) => f.value);

    const present = {
        highlights: Boolean(isPast && (t.winner || t.runner_up || t.top_scorer?.name || t.player_of_tournament)),
        offers: !isPast,
        teams: (t.team_flag_codes || []).length > 0,
    };

    return (
        <PublicPage
            title={t.name}
            accent={accent}
            hero={{
                crumbs: [{ label: t.name }],
                aside: <TournamentSwitcher variant="tournament" />,
                eyebrow: `${ORGANIZER[t.id] || 'Official'} · ${status}`,
                title: t.name,
                lead: t.tagline || (t.wikipedia_extract ? `${t.wikipedia_extract.substring(0, 150)}…` : ''),
                background: t.organizer_card_bg,
                media: t.trophy_image ? { src: t.trophy_image, alt: `${name} trophy`, plain: true } : undefined,
                stats: facts,
                extra: <div className="flex flex-wrap gap-2">{[dates, ...(t.hosts || [])].filter(Boolean).map((x) => <Chip key={x}>{x}</Chip>)}</div>,
                actions: isPast
                    ? (next && <PillLink to={next} variant="light" size="lg" arrow>{`Plan for ${upcoming.short_name}`}</PillLink>)
                    : <PillLink to={plan} variant="light" size="lg" arrow>Plan my trip</PillLink>,
            }}
            sections={copy.sections.filter((s) => present[s.id])}
            closing={{
                copy: isPast ? copy.closing_past : { ...copy.closing, title: fill(copy.closing.title, name) },
                primary: isPast && next ? next : (isPast ? plannerPath() : plan),
                secondary: to('partners.index'),
            }}
        >
            <div style={{ '--partner-accent': accent }}>
                {present.highlights && <Section id="highlights" title="Tournament highlights"><Highlights t={t} /></Section>}
                {present.offers && (
                    <Section id="offers" eyebrow={copy.offers_eyebrow} title={fill(copy.offers_title, name)} text={copy.offers_text}>
                        {listings.length === 0 ? (
                            <Empty icon="fas fa-suitcase-rolling" title="No packages yet. Price your own trip instead.">
                                <PillLink to={plan}>Plan my trip</PillLink>
                            </Empty>
                        ) : (
                            <Grid>
                                {listings.map((l) => (
                                    <ListingCard
                                        key={l.id}
                                        listing={l}
                                        accent={l.publisher?.theme_accent || accent}
                                        eyebrow={l.publisher ? `By ${l.publisher.display_name}` : undefined}
                                        meta={[priceFact(l)]}
                                    />
                                ))}
                            </Grid>
                        )}
                    </Section>
                )}
                {present.teams && (
                    <Section id="teams" title={`${t.team_flag_codes.length} ${isPast ? 'teams took part' : 'teams to watch'}`}>
                        <TeamsGrid codes={t.team_flag_codes} baseUrl={assetUrl || ''} wikiFlags={t.wikipedia_flags || {}} />
                    </Section>
                )}
            </div>
        </PublicPage>
    );
}
