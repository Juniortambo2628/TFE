import React from 'react';
import { usePage } from '@inertiajs/react';
import PublicPage from '@/Layouts/PublicPage';
import { Grid, Section, Steps, to } from '@/Components/Public/Blocks';
import ListingCard from '@/Components/Public/ListingCard';
import { ListingDetails } from '@/Components/Public/ListingDetails';
import { formatSchedule } from '@/lib/schedule';
import { plannerPath } from '@/lib/siteKit';
import { formatMoney, titleCase } from '@/lib/utils';

/**
 * /listings/{id}: the details and booking panel, how booking works (said
 * before the visitor meets the sign-in), and more from the same partner.
 * Words: `pages.listing`.
 */
export default function ListingShow({ listing, tournament, more = [], onlinePayment = false }) {
    const copy = usePage().props.v2Pages.listing;
    const { publisher } = listing;
    const present = { details: true, how: listing.type === 'package' || listing.type === 'tour', more: more.length > 0 };

    return (
        <PublicPage
            title={listing.name}
            accent={publisher?.theme_accent}
            hero={{
                crumbs: publisher?.slug
                    ? [
                        { label: 'Partners', href: route('partners.index') },
                        { label: publisher.display_name, href: route('partners.hub', publisher.slug) },
                        { label: listing.name },
                    ]
                    : [{ label: listing.name }],
                eyebrow: [titleCase(listing.type), tournament?.short_name].filter(Boolean).join(' · '),
                title: listing.name,
                lead: `Published by ${publisher?.display_name || 'The Football Experience'}`,
                background: listing.hero_image,
            }}
            sections={copy.sections.filter((s) => present[s.id])}
            closing={{ copy: copy.closing, primary: plannerPath({ tournament: tournament?.id }), secondary: to('partners.index') }}
        >
            <Section id="details"><ListingDetails listing={listing} tournament={tournament} onlinePayment={onlinePayment} /></Section>
            {present.how && <Section id="how" eyebrow={copy.how.eyebrow} title={copy.how.title}><Steps steps={copy.how.steps} /></Section>}
            {present.more && (
                <Section id="more" eyebrow={copy.more_eyebrow} title={`More from ${publisher?.display_name || 'this partner'}`}>
                    <Grid>
                        {more.map((m) => {
                            const when = formatSchedule(m.starts_at, m.ends_at, m.location);
                            return (
                                <ListingCard
                                    key={m.id}
                                    listing={m}
                                    accent={publisher?.theme_accent}
                                    eyebrow={titleCase(m.type)}
                                    meta={when ? [{ label: 'When', value: when }] : []}
                                    status={Number(m.base_price) === 0 ? 'Free' : formatMoney(m.base_price, m.currency || 'USD')}
                                />
                            );
                        })}
                    </Grid>
                </Section>
            )}
        </PublicPage>
    );
}
