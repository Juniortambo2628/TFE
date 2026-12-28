import React from 'react';
import { usePage } from '@inertiajs/react';
import { ImageCard, PillLink } from '@okjt/site';
import { CardDeck, CardRail, CursorLight, StudioHero } from '@okjt/site/studio';
import '@okjt/site/studio.css';
import SiteFrame from '@/Layouts/SiteFrame';
import BackNav from '@/Components/Common/BackNav';
import { Grid, Section, actionTo, to } from '@/Components/Public/Blocks';
import ClosingCard from '@/Components/Public/ClosingCard';
import QuestionPairs from '@/Components/Public/QuestionPairs';
import { useNarrow } from '@/hooks/useNarrow';
import { toStat } from '@/lib/siteKit';

/**
 * /for-fans, /for-partners, /for-schools: how one audience uses TFE before
 * they sign up, laid out as Mkreativity's landing pages: the hero with its
 * numbers, their questions, the steps sliding past, the screens that do them,
 * the other two audiences and a closing card.
 *
 * Words: config/landing_v2.php `walkthroughs.{audience}`, editable in Admin.
 */
export default function Walkthrough({ page, others = [] }) {
    const { publicImages } = usePage().props;
    const narrow = useNarrow();
    const action = actionTo(page.cta.action);

    return (
        <SiteFrame title={page.title} description={page.tagline}>
            <CursorLight />
            <StudioHero
                scrim
                flash={false}
                image={page.background}
                above={<div className="tfe-studio-crumbs"><BackNav crumbs={[{ label: page.title }]} /></div>}
                eyebrow={page.eyebrow}
                title={page.headline}
                accent={page.accent}
                lead={page.tagline}
                stats={page.glance.map(toStat)}
                actions={(
                    <>
                        <PillLink to={action} variant="light" size="lg" arrow>{page.cta.label}</PillLink>
                        <PillLink to="#steps" variant="glass" size="lg">See the steps</PillLink>
                    </>
                )}
            />

            <QuestionPairs questions={page.questions} />

            <div className="tfe-short-rail">
                <CardRail
                    id="steps"
                    length="300vh"
                    eyebrow={page.steps.eyebrow}
                    title={page.steps.title}
                    items={page.chapters.map((c) => ({ title: c.title, when: c.when, text: c.text, image: c.photo }))}
                />
            </div>

            <CardDeck
                id="screens"
                pace={45}
                eyebrow={page.screens.eyebrow}
                line={page.screens.line}
                cards={page.chapters.map((c) => {
                    const phone = narrow && c.phone;
                    return {
                        title: c.title,
                        text: `${c.points.join('. ')}.`,
                        frame: { src: phone || c.image, alt: `${c.title}: the screen on a ${phone ? 'phone' : 'laptop'}` },
                    };
                })}
            />

            {others.length > 0 && (
                <Section eyebrow="Also on TFE" title="How others use it">
                    <Grid columns={2}>
                        {others.map((o) => <ImageCard key={o.audience} to={to('walkthrough', o.audience)} image={o.background} tags={[o.title]} title={o.headline} text={o.tagline} />)}
                    </Grid>
                </Section>
            )}

            <ClosingCard large copy={{ ...page.cta, primary: page.cta.label }} primary={action} secondary="/" image={publicImages?.closing} />
        </SiteFrame>
    );
}
