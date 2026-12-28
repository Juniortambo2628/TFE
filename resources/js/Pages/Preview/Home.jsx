import React, { useEffect, useMemo } from 'react';
import { usePage } from '@inertiajs/react';
import { Container, ImageCard, PillLink, RollingWord, useRolling } from '@okjt/site';
import { BlurWords, CardDeck, CardRail, CursorLight, ExpandCard, FlyThrough, LEAD, SectionTitle, StackCards, StudioHero, TITLE_XL, TallPairs } from '@okjt/site/studio';
import '@okjt/site/studio.css';
import SiteFrame from '@/Layouts/SiteFrame';
import StudioHeroPhotos from '@/Components/Public/StudioHeroPhotos';
import { HOME_DECK, HOME_PAIRS, HOME_RAIL, WHO } from '@/Data/studioPreview';
import { useNarrow } from '@/hooks/useNarrow';
import { preloadImage } from '@/Data/stadiumImages';
import { assetPath } from '@/lib/assets';
import { factRows } from '@/lib/landingV2';
import { PLANNER_PATH } from '@/lib/siteKit';
import { formatMoney } from '@/lib/utils';

const to = (name, params) => route(name, params, false);
const Eyebrow = ({ children }) => <p className="text-xs font-semibold text-accent">{children}</p>;

/**
 * PREVIEW: the home page laid out as Mkreativity's, from the kit's studio
 * pieces. A full-screen hero whose word rolls through the host cities with
 * each stadium behind it, who it is for (cards that stack), the host
 * countries (stadiums flying past), four questions, the screens (a turning
 * deck), how a trip runs (a sideways rail), trips to book and a closing card.
 */
export default function PreviewHome({ content, facts = {}, featuredPackages }) {
    const { tournament, publicImages } = usePage().props;
    const narrow = useNarrow();
    const grounds = useMemo(() => (tournament?.venues || [])
        .filter((v) => v.image && v.city && !v.is_alternate)
        .map((v) => ({ phrase: `${v.city}.`, city: v.city, venue: v.name, image: assetPath(v.image) })), [tournament?.id]);
    const cities = useMemo(() => grounds.filter((g, i) => grounds.findIndex((o) => o.city === g.city) === i), [grounds]);
    const roll = useRolling(cities, { interval: 4200 });
    const here = roll.item;
    useEffect(() => {
        const next = cities[(cities.indexOf(here) + 1) % cities.length];
        if (next) preloadImage(next.image);
    }, [here, cities]);

    const screens = content.explorer.areas.map((a) => ({
        title: a.label, text: a.summary,
        frame: { src: narrow ? a.phone : a.desktop, alt: `${a.label}: the screen on a ${narrow ? 'phone' : 'laptop'}` },
    }));
    const steps = content.journey.steps.map((s, i) => ({ title: s.title, text: s.text, when: HOME_RAIL.when[i], image: HOME_RAIL.images[i] }));

    return (
        <SiteFrame title="Plan your football trip" description={content.hero.tagline}>
            <CursorLight />
            <StudioHero
                flash={false}
                media={<StudioHeroPhotos image={here.image} />}
                eyebrow={`${tournament?.short_name || ''} · ${here.venue}`}
                lead={content.hero.tagline}
                stats={factRows(facts, content.facts).filter((f) => f.key !== 'tournaments').map(({ value, label }) => ({ value, label }))}
                actions={<>
                    <PillLink to={PLANNER_PATH} variant="light" size="lg" arrow>{content.hero.primary_cta}</PillLink>
                    <PillLink to={`${PLANNER_PATH}&venue=${encodeURIComponent(here.venue)}`} variant="glass" size="lg">{`Trip to ${here.city}`}</PillLink>
                </>}
            >
                <BlurWords text="Follow your team" />
                <span aria-hidden="true" className="flex flex-wrap items-end gap-x-[0.25em]">
                    <span className="block h-[1.15em] leading-[1.15]"><BlurWords text="to" delay={0.35} /></span>
                    <RollingWord item={here} className="min-w-[6em] leading-[1.15] text-accent" {...roll.hold} />
                </span>
                <span className="sr-only"> to {cities.map((c) => c.city).join(', ')}</span>
            </StudioHero>

            <StackCards
                id="who"
                eyebrow="Who it is for"
                title={<>Everyone on<br />the trip.</>}
                cards={content.audiences.map((a) => ({
                    title: a.title, text: a.text, ...WHO[a.id], image: `/assets/img/public/hero-for-${a.id}.webp`,
                    more: { label: 'See how it works', about: a.title, to: to('walkthrough', a.id) },
                }))}
            />

            <FlyThrough id="grounds" images={grounds.slice(0, 9).map((g) => g.image)}>
                <Eyebrow>{tournament?.name}</Eyebrow>
                <h2 className={`mt-4 ${TITLE_XL} text-ink`}>{(tournament?.hosts || []).map((h) => <span key={h} className="block">{h}.</span>)}</h2>
            </FlyThrough>

            <TallPairs
                id="questions"
                intro={<><Eyebrow>{HOME_PAIRS.eyebrow}</Eyebrow><h2 className={`mt-4 ${LEAD} text-ink`}>{HOME_PAIRS.lead}</h2></>}
                cards={HOME_PAIRS.cards}
            />

            <CardDeck id="inside" eyebrow={HOME_DECK.eyebrow} line={HOME_DECK.line} cards={screens} />
            <CardRail id="journey" eyebrow={HOME_RAIL.eyebrow} title={HOME_RAIL.title} items={steps} />

            {featuredPackages?.length > 0 && (
                <Container as="section" id="trips" className="py-24">
                    <SectionTitle eyebrow={content.trips.eyebrow} className="mb-10">{content.trips.title}</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {featuredPackages.slice(0, 6).map((l, i) => (
                            <ImageCard
                                key={l.id}
                                to={to('listings.show', l.id)}
                                image={cities[i % cities.length].image}
                                tags={[`From ${formatMoney(l.base_price, l.currency || 'USD')}`, l.nights && `${l.nights} nights`].filter(Boolean)}
                                title={l.name}
                                text={l.publisher ? `By ${l.publisher.display_name}` : undefined}
                            />
                        ))}
                    </div>
                </Container>
            )}

            <ExpandCard image={publicImages?.tribes || '/assets/img/public/hero-tribes.webp'}>
                <div>
                    <Eyebrow>Three steps to a price</Eyebrow>
                    <h2 className={`mt-4 ${TITLE_XL} text-ink`}>Be there<br /><span className="text-accent">when it starts.</span></h2>
                    <p className="mt-6 max-w-lg text-base leading-relaxed text-body sm:text-lg">{content.closing.text}</p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <PillLink to={PLANNER_PATH} variant="light" size="lg" arrow>{content.closing.primary}</PillLink>
                        <PillLink to="#trips" variant="glass" size="lg">{content.closing.secondary}</PillLink>
                    </div>
                </div>
            </ExpandCard>
        </SiteFrame>
    );
}
