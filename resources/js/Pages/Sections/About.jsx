import React from 'react';
import { usePage } from '@inertiajs/react';
import { ImageCard, PillLink } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import { Cards, Grid, Section, to } from '@/Components/Public/Blocks';
import { factRows } from '@/lib/landingV2';
import { PLANNER_PATH } from '@/lib/siteKit';

/** /about: what TFE is and who for, what we hold to, and who is behind it. Words: `pages.about`. */
export default function About({ hero, landing, facts = {} }) {
    const copy = usePage().props.v2Pages.about;

    return (
        <PublicPage
            title="About"
            hero={{
                crumbs: [{ label: 'About' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background,
                stats: factRows(facts, landing.facts).map(({ value, label }) => ({ value, label })),
                actions: <PillLink to={PLANNER_PATH} variant="light" size="lg" arrow>{copy.closing.primary}</PillLink>,
            }}
            sections={copy.sections}
            closing={{ copy: copy.closing, primary: PLANNER_PATH, secondary: to('walkthrough', 'fans') }}
        >
            <Section id="what" eyebrow={landing.about.eyebrow} title={landing.about.title} text={landing.about.text}>
                <Grid>
                    {landing.audiences.map((a) => <ImageCard key={a.id} to={to('walkthrough', a.id)} image={a.image} title={a.title} text={a.text} />)}
                </Grid>
            </Section>
            <Section id="principles" eyebrow={copy.principles.eyebrow} title={copy.principles.title} text={copy.principles.text}>
                <Cards items={copy.principles.items} />
            </Section>
            <Section id="behind" eyebrow={copy.behind.eyebrow} title={copy.behind.title} text={copy.behind.text} />
        </PublicPage>
    );
}
