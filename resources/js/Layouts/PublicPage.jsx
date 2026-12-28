import React from 'react';
import { SectionNav } from '@okjt/site';
import { StudioHero, TITLE_APP } from '@okjt/site/studio';
import '@okjt/site/studio.css';
import SiteFrame from '@/Layouts/SiteFrame';
import BackNav from '@/Components/Common/BackNav';
import ClosingCard from '@/Components/Public/ClosingCard';
import { assetPath } from '@/lib/assets';

/**
 * A public page people come to for something: a directory, a listing, the
 * contact form. The hero and closing card of the home page, shorter, with a
 * plain middle built from Components/Public/Blocks.
 *
 *   <PublicPage title="Partners" description="…" sections={[…]} closing={{…}}
 *     hero={{ crumbs, eyebrow, title, lead, background, actions, stats, extra, media, aside }}>
 *
 * `extra` sits over the buttons (search, dates); `media` is a logo or trophy;
 * `aside` is at the right of the breadcrumbs. `accent` is a partner's or
 * tournament's own colour, used for the page's small words.
 */
export default function PublicPage({ title, description, accent, hero, sections = [], closing, children }) {
    return (
        <SiteFrame title={title} description={description || hero.lead || ''}>
            <div className="tfe-pub" style={accent ? { '--tfe-pub-accent': accent } : undefined} data-accent={accent ? '' : undefined}>
                <StudioHero
                    scrim
                    flash={false}
                    image={assetPath(hero.background || '/assets/img/backdrops/night-stadium.jpg')}
                    above={(
                        <>
                            <div className="tfe-studio-crumbs"><BackNav crumbs={hero.crumbs} />{hero.aside}</div>
                            {hero.media && (
                                <img
                                    src={assetPath(hero.media.src)}
                                    alt={hero.media.alt || ''}
                                    className={`tfe-pub-media ${hero.media.plain ? '' : 'tfe-pub-media--tile'}`}
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                            )}
                        </>
                    )}
                    eyebrow={hero.eyebrow}
                    title={hero.title}
                    titleClass={TITLE_APP}
                    lead={hero.lead}
                    stats={hero.stats}
                    actions={(hero.extra || hero.actions) && <>{hero.extra && <div className="basis-full">{hero.extra}</div>}{hero.actions}</>}
                />
                {/* Not wrapped: a sticky bar only sticks inside its own parent. */}
                {sections.length > 1 && <SectionNav label="On this page" sections={sections} />}
                {children}
            </div>
            {closing && <ClosingCard {...closing} />}
        </SiteFrame>
    );
}
