import React from 'react';
import { usePage } from '@inertiajs/react';
import { MediaFrame, PillLink, ShowcaseTabs } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import { Cards, Points, Section, actionTo } from '@/Components/Public/Blocks';
import { useNarrow } from '@/hooks/useNarrow';
import { faIcon } from '@/lib/faIcon';
import { PLANNER_PATH } from '@/lib/siteKit';

/** One area of the platform: its screen, what it does and where to go for it. */
function Area({ area, narrow }) {
    return (
        <div className="grid w-full gap-6">
            <MediaFrame
                variant={narrow ? 'phone' : 'browser'}
                className={narrow ? 'mx-auto max-w-[14rem]' : ''}
                media={{ src: narrow ? area.phone : area.desktop, alt: `${area.label}: the screen on a ${narrow ? 'phone' : 'laptop'}`, url: window.location.host }}
            />
            <div>
                <h3 className="font-display text-2xl text-ink">{area.label}</h3>
                <p className="mb-5 mt-2 text-soft">{area.summary}</p>
                <Points points={area.points} />
                <div className="mt-6"><PillLink to={actionTo(area.action)} arrow>{area.cta_label}</PillLink></div>
            </div>
        </div>
    );
}

/**
 * /features: the real screens, one area at a time (a link to
 * `#inside-tickets` opens that one), then the smaller features. Words:
 * `pages.features` and the home page's `explorer`.
 */
export default function Features({ hero, landing }) {
    const copy = usePage().props.v2Pages.features;
    const narrow = useNarrow();

    return (
        <PublicPage
            title="Features"
            hero={{
                crumbs: [{ label: 'Features' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background,
                actions: <PillLink to="#inside" variant="light" size="lg" arrow>{copy.sections[0].label}</PillLink>,
            }}
            sections={copy.sections}
            closing={{ copy: copy.closing, primary: PLANNER_PATH, secondary: actionTo('route:services') }}
        >
            <Section id="inside" eyebrow={landing.explorer.eyebrow} title={landing.explorer.title}>
                <ShowcaseTabs
                    hash
                    label={landing.explorer.title}
                    items={landing.explorer.areas.map((a) => ({
                        id: `inside-${a.id}`, name: a.label, note: a.summary, icon: faIcon(a.icon),
                        render: () => <Area area={a} narrow={narrow} />,
                    }))}
                />
            </Section>
            <Section id="more" eyebrow={copy.more.eyebrow} title={copy.more.title} text={copy.more.text}>
                <Cards items={copy.more.items} />
            </Section>
        </PublicPage>
    );
}
