import React from 'react';
import { Link } from '@inertiajs/react';
import { ImageCard, PillLink } from '@okjt/site';
import { Grid, Section, to } from '@/Components/Public/Blocks';

const CHIP = 'inline-flex rounded-full border border-white/25 bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur';

/**
 * Partner categories, each with its partner types and how many there are,
 * leading to the directory. A type with none still shows, so a prospective
 * partner sees where they would fit, but is no link to an empty page.
 */
export default function PartnerCategories({ partners, counts = {}, typeLabels = {} }) {
    return (
        <Section
            id="partners"
            eyebrow={partners.eyebrow}
            title={partners.title}
            text={partners.text}
            actions={(
                <>
                    <PillLink to={to('partners.index')} arrow>{partners.directory_label}</PillLink>
                    <PillLink to={to('walkthrough', 'partners')} variant="outline">{partners.cta_label}</PillLink>
                </>
            )}
        >
            <Grid columns={4}>
                {partners.categories.map((c) => (
                    <ImageCard key={c.id} image={c.image} title={c.label} titleClass="text-xl sm:text-2xl" text={c.text} className="min-h-[17rem] sm:min-h-[24rem]">
                        <ul className="mt-4 flex flex-wrap gap-2">
                            {c.types.map((t) => (
                                <li key={t}>
                                    {counts[t] > 0
                                        ? <Link href={`${to('partners.index')}?type=${encodeURIComponent(t)}`} className={`${CHIP} hover:bg-white hover:text-black`}>{typeLabels[t] || t} · {counts[t]}</Link>
                                        : <span className={CHIP}>{typeLabels[t] || t}</span>}
                                </li>
                            ))}
                        </ul>
                    </ImageCard>
                ))}
            </Grid>
        </Section>
    );
}
