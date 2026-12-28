import React from 'react';
import { usePage } from '@inertiajs/react';
import { Eyebrow, ImageCard, PillLink } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import { Points, Section, actionTo, to } from '@/Components/Public/Blocks';
import PartnerCategories from '@/Components/Public/PartnerCategories';
import { PLANNER_PATH } from '@/lib/siteKit';

/** /services: what TFE does for fans, partners and schools, then the partner types. Words: `pages.services`. */
export default function Services({ hero, landing, partnerCounts = {}, partnerTypeLabels = {} }) {
    const copy = usePage().props.v2Pages.services;
    const images = Object.fromEntries(landing.audiences.map((a) => [`for-${a.id}`, a.image]));

    return (
        <PublicPage
            title="Services"
            hero={{
                crumbs: [{ label: 'Services' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background,
                actions: <PillLink to={PLANNER_PATH} variant="light" size="lg" arrow>{copy.closing.primary}</PillLink>,
            }}
            sections={copy.sections}
            closing={{ copy: copy.closing, primary: PLANNER_PATH, secondary: to('contact') }}
        >
            {copy.groups.map((g, i) => (
                <Section key={g.id} id={g.id}>
                    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-16">
                        <ImageCard image={g.image || images[g.id]} className={`min-h-[16rem] lg:min-h-[28rem] ${i % 2 ? 'lg:order-2' : ''}`} />
                        <div>
                            <Eyebrow>{g.eyebrow}</Eyebrow>
                            <h2 className="mt-4 font-display text-3xl font-light tracking-tight text-ink sm:text-4xl">{g.title}</h2>
                            <p className="mb-6 mt-4 text-soft">{g.text}</p>
                            <Points points={g.items} />
                            <div className="mt-8"><PillLink to={actionTo(g.action)} arrow>{g.link_label}</PillLink></div>
                        </div>
                    </div>
                </Section>
            ))}
            <PartnerCategories partners={landing.partners} counts={partnerCounts} typeLabels={partnerTypeLabels} />
        </PublicPage>
    );
}
