import React from 'react';
import { usePage } from '@inertiajs/react';
import { Chip, PillLink } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import GlassPill from '@/Components/Common/GlassPill';
import { Cards, Empty, Grid, Section, Steps, to } from '@/Components/Public/Blocks';
import ListingCard from '@/Components/Public/ListingCard';
import { PartnerHubTicket, partnerEyebrow, scheduleFacts } from '@/Components/Public/PartnerHubPieces';
import { fill } from '@/lib/landingV2';
import { PLANNER_PATH } from '@/lib/siteKit';

/**
 * /partners/{slug}: a partner's own page. Who they are and their numbers,
 * what they do and how it works for their kind of partner (from the server),
 * then what they have on sale. Words: `pages.hub`.
 */
export default function PartnerHub({ profile, listings = [], tickets = [], steps = [], pillars = [] }) {
    const { v2Pages, publicImages } = usePage().props;
    const copy = v2Pages.hub;
    const name = profile.display_name;
    const accent = profile.theme_accent || '#dc143c';
    const tags = profile.service_tags || [];
    const present = {
        about: !!(profile.about || tags.length),
        support: pillars.length > 0,
        steps: steps.length > 0,
        tickets: tickets.length > 0,
        listings: true,
    };

    return (
        <PublicPage
            title={name}
            accent={accent}
            hero={{
                crumbs: [{ label: 'Partners', href: route('partners.index') }, { label: name }],
                eyebrow: `Official ${partnerEyebrow(profile.partner_type_label)} Partner`,
                title: name,
                lead: profile.tagline,
                background: profile.hero_image || publicImages?.partners || '/assets/img/backdrops/stadium-fans.jpg',
                media: profile.logo_url ? { src: profile.logo_url, alt: name } : undefined,
                stats: (profile.stats || []).slice(0, 4).map(({ value, label }) => ({ value: String(value), label })),
                extra: profile.verification_status === 'verified' && <Chip>{copy.verified}</Chip>,
                actions: (
                    <>
                        {profile.contact_email && <PillLink to={`mailto:${profile.contact_email}`} variant="light" size="lg">{copy.contact}</PillLink>}
                        {profile.website_url && <PillLink to={profile.website_url} variant="glass" size="lg" arrow>{copy.website}</PillLink>}
                    </>
                ),
            }}
            sections={copy.sections.filter((s) => present[s.id])}
            closing={{ copy: { ...copy.closing, title: fill(copy.closing.title, name) }, primary: PLANNER_PATH, secondary: to('partners.index') }}
        >
            {present.about && (
                <Section id="about" eyebrow={profile.partner_type_label} title={`About ${name}`}>
                    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                        {/* Partner-authored: text, never HTML. */}
                        {profile.about && <p className="whitespace-pre-line text-lg leading-relaxed text-body lg:col-span-7">{profile.about}</p>}
                        {tags.length > 0 && (
                            <div className="lg:col-span-5">
                                <h3 className="mb-4 text-sm font-semibold text-soft">{copy.offer_title}</h3>
                                <div className="flex flex-wrap gap-2">{tags.map((t) => <GlassPill key={t} size="sm">{t}</GlassPill>)}</div>
                            </div>
                        )}
                    </div>
                </Section>
            )}
            {present.support && (
                <Section id="support" eyebrow={copy.support_eyebrow} title={fill(copy.support_title, name)}>
                    <Cards items={pillars.map((p) => ({ icon: `fas ${p.icon}`, title: p.title, text: p.body }))} />
                </Section>
            )}
            {present.steps && (
                <Section id="steps" eyebrow={copy.steps_eyebrow} title={copy.steps_title}>
                    <Steps steps={steps.map((s) => ({ title: s.title || s.label, text: s.body || s.description }))} />
                </Section>
            )}
            {present.tickets && (
                <Section id="tickets" eyebrow={copy.tickets_eyebrow} title={copy.tickets_title}>
                    <Grid>{tickets.map((t) => <PartnerHubTicket key={t.id} ticket={t} accent={accent} />)}</Grid>
                </Section>
            )}
            <Section id="listings" eyebrow={copy.listings_eyebrow} title={fill(copy.listings_title, name)}>
                {listings.length === 0
                    ? <Empty icon="fas fa-box-open" title={copy.listings_empty} />
                    : <Grid>{listings.map((l) => <ListingCard key={l.id} listing={l} accent={accent} status={l.tournament_short || undefined} meta={scheduleFacts(l)} />)}</Grid>}
            </Section>
        </PublicPage>
    );
}
