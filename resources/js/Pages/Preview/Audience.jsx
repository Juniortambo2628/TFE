import React from 'react';
import { Container, ImageCard, PillLink } from '@okjt/site';
import { CardDeck, CardRail, CursorLight, ExpandCard, LEAD, SectionTitle, StudioHero, TITLE_XL, TallPairs } from '@okjt/site/studio';
import '@okjt/site/studio.css';
import SiteFrame from '@/Layouts/SiteFrame';
import BackNav from '@/Components/Common/BackNav';
import { FANS_PAIRS, FANS_RAIL_IMAGES } from '@/Data/studioPreview';
import { useNarrow } from '@/hooks/useNarrow';
import { actionPath } from '@/lib/siteKit';

const to = (name, params) => route(name, params, false);
const Eyebrow = ({ children }) => <p className="text-xs font-semibold text-accent">{children}</p>;

/**
 * PREVIEW: /for-fans laid out as Mkreativity's landing pages: the hero, the
 * questions, how it runs, the screens, the other pages and a closing card.
 */
export default function PreviewAudience({ page, others = [] }) {
    const narrow = useNarrow();
    const action = <PillLink to={actionPath(page.cta.action, (n) => to(n))} variant="light" size="lg" arrow>{page.cta.label}</PillLink>;
    return (
        <SiteFrame title={page.title} description={page.tagline}>
            <CursorLight />
            <StudioHero
                flash={false}
                image={page.background}
                above={<div className="tfe-studio-crumbs"><BackNav crumbs={[{ label: page.title }]} /></div>}
                eyebrow={page.eyebrow}
                title="Your tournament trip,"
                accent="step by step."
                lead={page.tagline}
                stats={[{ value: 3, label: 'steps to a price, no account' }, { value: 7, label: 'currencies to see it in' }, { value: 48, suffix: 'h', label: 'to pay once your place is held' }]}
                actions={<>{action}<PillLink to="#steps" variant="glass" size="lg">See the steps</PillLink></>}
            />

            <TallPairs
                intro={<><Eyebrow>{FANS_PAIRS.eyebrow}</Eyebrow><h2 className={`mt-4 ${LEAD} text-ink`}>{FANS_PAIRS.lead}</h2></>}
                cards={FANS_PAIRS.cards}
            />

            <CardRail id="steps" eyebrow="From start to finish" title="From match to stadium." items={page.chapters.map((c, i) => ({ title: c.title, when: c.when, text: c.text, image: FANS_RAIL_IMAGES[i] }))} />

            <CardDeck
                eyebrow="The screens that do it"
                line="Your matches · your seats · your stay · your tribe ·"
                cards={page.chapters.filter((c) => c.phone).map((c) => ({ title: c.title, text: c.points.join('. ') + '.', frame: { src: narrow ? c.phone : c.image, alt: `${c.title}: the screen` } }))}
            />

            <Container as="section" className="py-24">
                <SectionTitle eyebrow="Also on TFE" className="mb-10">How others use it.</SectionTitle>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {others.map((o) => <ImageCard key={o.audience} to={to('walkthrough', o.audience)} image={o.background} tags={[o.title]} title={o.headline} text={o.tagline} />)}
                </div>
            </Container>

            <ExpandCard image="/assets/img/public/hero-features.webp">
                <div>
                    <Eyebrow>{page.cta.text}</Eyebrow>
                    <h2 className={`mt-4 ${TITLE_XL} text-ink`}>Ready to<br /><span className="text-accent">plan yours?</span></h2>
                    <div className="mt-8 flex flex-wrap gap-3">{action}<PillLink to="/" variant="glass" size="lg">{page.cta.secondary}</PillLink></div>
                </div>
            </ExpandCard>
        </SiteFrame>
    );
}
