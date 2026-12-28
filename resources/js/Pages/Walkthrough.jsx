import React, { useMemo, useSyncExternalStore } from 'react';
import { usePage } from '@inertiajs/react';
import { Container, ImageCard, JourneyChapter, JourneyGlance, PhotoHero, PillLink, SectionHeading, SectionNav } from '@okjt/site';
import SiteFrame from '@/Layouts/SiteFrame';
import BackNav from '@/Components/Common/BackNav';
import { actionPath, toChapter } from '@/lib/siteKit';

const NARROW = '(max-width: 639.98px)';
const onNarrow = (changed) => {
    const query = window.matchMedia(NARROW);
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
};

const routePath = (name) => route(name, undefined, false);

/**
 * /for-fans, /for-partners, /for-schools: how one audience uses TFE, step by
 * step, before they sign up. On the OKJT site kit, laid out as Najenga's
 * journeys: photo hero with the numbers at a glance, the sticky bar of steps,
 * one chapter per step with the real screen that does it, the other two
 * audiences, and this audience's own call to action.
 *
 * Copy: config/landing_v2.php `walkthroughs.{audience}`, editable from Admin
 * -> Content -> Landing v2.
 */
export default function Walkthrough({ page, others = [] }) {
    const { publicImages } = usePage().props;
    const narrow = useSyncExternalStore(onNarrow, () => window.matchMedia(NARROW).matches, () => false);
    const chapters = page.chapters.map((c, i) => toChapter(c, i, { narrow, host: window.location.host }));
    const cta = { to: actionPath(page.cta.action, routePath), label: page.cta.label };

    const closing = useMemo(() => ({
        place: publicImages?.closing || '/assets/img/backdrops/night-stadium.jpg',
        eyebrow: page.eyebrow,
        title: page.cta.title,
        text: page.cta.text,
        primary: { to: actionPath(page.cta.action, routePath), label: page.cta.label },
        secondary: { to: '/', label: page.cta.secondary },
    }), [page, publicImages]);

    return (
        <SiteFrame title={page.title} description={page.tagline} closing={closing}>
            <div className="tfe-site-hero">
                <Container className="tfe-site-crumbs"><BackNav crumbs={[{ label: page.title }]} /></Container>
                <PhotoHero
                    tall
                    image={page.background}
                    eyebrow={page.eyebrow}
                    title={page.headline}
                    text={page.tagline}
                    after={<JourneyGlance journey={{ glance: page.glance.map((g) => [g.value, g.label]) }} />}
                >
                    <PillLink to={cta.to} size="lg">{cta.label}</PillLink>
                    <PillLink to="#step-1" variant="glass" size="lg">See the steps</PillLink>
                </PhotoHero>
            </div>

            {/* Not wrapped: a sticky bar only sticks inside its own parent. */}
            <SectionNav label="Steps" numbered className="mt-16 lg:mt-24" sections={chapters.map((c) => ({ id: c.id, label: c.title }))} />

            <Container className="py-14 lg:py-20">
                {chapters.map((c, i) => <JourneyChapter key={c.id} chapter={c} index={i} />)}
            </Container>

            {others.length > 0 && (
                <Container className="pb-14 lg:pb-20">
                    <SectionHeading eyebrow="Also on TFE" title="How others use it" />
                    <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
                        {others.map((o) => (
                            <ImageCard key={o.audience} to={route('walkthrough', o.audience, false)} image={o.background} tags={[o.title]} title={o.headline} text={o.tagline} />
                        ))}
                    </div>
                </Container>
            )}
        </SiteFrame>
    );
}
