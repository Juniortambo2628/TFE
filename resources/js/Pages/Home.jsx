import React, { useEffect, useMemo } from 'react';
import { usePage } from '@inertiajs/react';
import { Eyebrow, FaqSection, ImageCard, PillLink, RollingWord, useRolling } from '@okjt/site';
import { BlurWords, CardDeck, CardRail, CursorLight, FlyThrough, StackCards, StudioHero, TITLE_XL } from '@okjt/site/studio';
import '@okjt/site/studio.css';
import SiteFrame from '@/Layouts/SiteFrame';
import TournamentSwitcher from '@/Components/Common/TournamentSwitcher';
import { SkeletonCards } from '@/Components/Common/Skeleton';
import { Grid, Section, to } from '@/Components/Public/Blocks';
import ClosingCard from '@/Components/Public/ClosingCard';
import CommunityPreview from '@/Components/Public/CommunityPreview';
import PartnerCategories from '@/Components/Public/PartnerCategories';
import QuestionPairs from '@/Components/Public/QuestionPairs';
import StudioHeroPhotos from '@/Components/Public/StudioHeroPhotos';
import { useNarrow } from '@/hooks/useNarrow';
import { preloadImage } from '@/Data/stadiumImages';
import { assetPath } from '@/lib/assets';
import { factRows, fill } from '@/lib/landingV2';
import { PLANNER_PATH, plannerPath } from '@/lib/siteKit';
import { formatMoney } from '@/lib/utils';

/**
 * The home page, laid out as Mkreativity's from the site kit's studio pieces:
 * a hero whose word rolls through the host cities with each stadium behind
 * it, who TFE is for, the questions, the host countries, the screens, how a
 * trip runs, then what is on it now (trips, partners, the community), the
 * other questions and a closing card.
 *
 * Words: config/landing_v2.php, editable in Admin -> Content. The numbers are
 * counted on the server.
 */
export default function Home({ content, facts = {}, partnerCounts = {}, partnerTypeLabels = {}, featuredPackages, communityPreview }) {
    const { tournament, publicImages } = usePage().props;
    const narrow = useNarrow();
    const grounds = useMemo(() => (tournament?.venues || []).filter((v) => v.image && v.city && !v.is_alternate), [tournament?.id]);
    const cities = useMemo(() => {
        const found = grounds.filter((g, i) => grounds.findIndex((o) => o.city === g.city) === i)
            .map((v) => ({ phrase: `${v.city}.`, city: v.city, venue: v.name, image: assetPath(v.image) }));
        // A tournament with no stadium photos of its own still has a hero.
        return found.length ? found : [{ phrase: 'the stadium.', image: assetPath(publicImages?.closing || '/assets/img/backdrops/night-stadium.jpg') }];
    }, [grounds, publicImages]);
    const roll = useRolling(cities, { interval: 4200 });
    const here = roll.item;
    useEffect(() => {
        const next = cities[(cities.indexOf(here) + 1) % cities.length];
        if (next) preloadImage(next.image);
    }, [here, cities]);

    // "Follow your team" / "to Nairobi.": the last word leads into the city.
    const words = content.hero.title.trim().split(/\s+/);
    const last = words.pop();

    return (
        <SiteFrame title="Plan your football trip" description={content.hero.tagline}>
            <CursorLight />
            <StudioHero
                scrim
                flash={false}
                media={<StudioHeroPhotos image={here.image} />}
                above={<div className="tfe-studio-crumbs tfe-studio-crumbs--end"><TournamentSwitcher variant="landing" /></div>}
                eyebrow={[tournament?.short_name, here.venue].filter(Boolean).join(' · ')}
                lead={content.hero.tagline}
                stats={factRows(facts, content.facts).filter((f) => f.key !== 'tournaments').map(({ value, label }) => ({ value, label }))}
                actions={(
                    <>
                        <PillLink to={PLANNER_PATH} variant="light" size="lg" arrow>{content.hero.primary_cta}</PillLink>
                        {here.city && <PillLink to={plannerPath({ venue: here.venue })} variant="glass" size="lg" {...roll.hold}>{fill(content.hero.city_cta, here.city)}</PillLink>}
                    </>
                )}
            >
                <BlurWords text={words.join(' ')} />
                <span aria-hidden="true" className="flex flex-wrap items-end gap-x-[0.25em]">
                    <span className="block h-[1.15em] leading-[1.15]"><BlurWords text={last} delay={0.35} /></span>
                    <RollingWord item={here} className="min-w-[6em] leading-[1.15] text-accent" {...roll.hold} />
                </span>
                <span className="sr-only"> {last} {cities.map((c) => c.city || c.phrase).join(', ')}</span>
            </StudioHero>

            <StackCards
                id="who"
                eyebrow={content.audiences_heading.eyebrow}
                title={content.audiences_heading.title}
                cards={content.audiences.map((a) => ({
                    title: a.title, text: a.text, who: a.who, kinds: a.kinds, image: a.image,
                    more: { label: a.link_label, about: a.title, to: to('walkthrough', a.id) },
                }))}
            />

            <QuestionPairs questions={content.questions} />

            {grounds.length > 2 && (
                <div className="tfe-short-scene">
                    <FlyThrough id="grounds" length="190vh" images={grounds.slice(0, 9).map((g) => assetPath(g.image))}>
                        <Eyebrow>{tournament.name}</Eyebrow>
                        <h2 className={`mt-4 ${TITLE_XL} text-ink`}>{(tournament.hosts || []).map((h) => <span key={h} className="block">{h}.</span>)}</h2>
                    </FlyThrough>
                </div>
            )}

            <CardDeck
                id="inside"
                pace={45}
                eyebrow={content.explorer.eyebrow}
                line={content.explorer.line}
                cards={content.explorer.areas.map((a) => ({
                    title: a.label, text: a.summary,
                    frame: { src: narrow ? a.phone : a.desktop, alt: `${a.label}: the screen on a ${narrow ? 'phone' : 'laptop'}` },
                }))}
            />
            <CardRail id="journey" length="300vh" eyebrow={content.journey.eyebrow} title={content.journey.title} items={content.journey.steps} />

            {(!featuredPackages || featuredPackages.length > 0) && (
                <Section id="trips" eyebrow={content.trips.eyebrow} title={content.trips.title} text={content.trips.text}>
                    {!featuredPackages ? <SkeletonCards count={3} /> : (
                        <Grid>
                            {featuredPackages.slice(0, narrow ? 3 : 6).map((l, i) => (
                                <ImageCard
                                    key={l.id}
                                    to={to('listings.show', l.id)}
                                    // Several listings share one stock photo, so each shows a host stadium.
                                    image={cities[i % cities.length].image}
                                    tags={[`From ${formatMoney(l.base_price, l.currency || 'USD')}`, l.nights && `${l.nights} nights`, l.is_sold_out && 'Sold out'].filter(Boolean)}
                                    title={l.name}
                                    text={l.publisher ? `By ${l.publisher.display_name}` : undefined}
                                />
                            ))}
                        </Grid>
                    )}
                </Section>
            )}

            <PartnerCategories partners={content.partners} counts={partnerCounts} typeLabels={partnerTypeLabels} />
            <CommunityPreview copy={content.community} preview={communityPreview} posts={narrow ? 3 : 4} />
            <FaqSection id="faq" eyebrow={content.faq.eyebrow} title={content.faq.home_title} items={content.faq.items.filter((i) => !i.in_cards)} />

            <ClosingCard large copy={content.closing} primary={PLANNER_PATH} secondary="#trips" image={publicImages?.tribes} />
        </SiteFrame>
    );
}
