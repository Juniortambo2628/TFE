import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import PublicPage from '@/Layouts/PublicPage';
import AccentCard from '@/Components/Common/AccentCard';
import { ChipRow, Empty, Grid, ResultsHead, Section, to } from '@/Components/Public/Blocks';

/**
 * /partners: the directory. The search is in the hero, the filters are one
 * row of chips each, and all of it is in the address, so a filtered list can
 * be sent as a link. Words: `pages.partners`.
 */
export default function PartnersIndex({ profiles = [], partner_types = {}, tournaments = [], filters = {} }) {
    const { v2Pages, publicImages } = usePage().props;
    const copy = v2Pages.partners;
    const [q, setQ] = useState(filters.q || '');
    const [type, setType] = useState(filters.type || '');
    const [tournamentId, setTournamentId] = useState(filters.tournament_id || '');
    const first = useRef(true);

    // Debounced, and not on first render: the page already has these results.
    useEffect(() => {
        if (first.current) { first.current = false; return undefined; }
        const t = setTimeout(() => {
            const params = Object.fromEntries(Object.entries({ q, type, tournament_id: tournamentId }).filter(([, v]) => v));
            router.get(route('partners.index'), params, { preserveState: true, preserveScroll: true, replace: true });
        }, 350);
        return () => clearTimeout(t);
    }, [q, type, tournamentId]);

    const [one, many = one] = String(copy.count).split('|');

    return (
        <PublicPage
            title="Partners"
            hero={{
                crumbs: [{ label: 'Partners' }], eyebrow: copy.eyebrow, title: copy.title, lead: copy.tagline,
                background: publicImages?.partners || '/assets/img/backdrops/stadium-fans.jpg',
                extra: (
                    <label className="tfe-pub-search">
                        <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span className="sr-only">{copy.search}</span>
                        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={copy.search} />
                    </label>
                ),
            }}
            closing={{ copy: copy.closing, primary: to('contact'), secondary: to('walkthrough', 'partners') }}
        >
            <Section id="directory">
                <div className="grid gap-3">
                    <ChipRow label={copy.type_label} all={copy.all} value={type} onPick={setType}
                        options={Object.entries(partner_types).map(([value, label]) => ({ value, label }))} />
                    <ChipRow label={copy.tournament_label} all={copy.all} value={tournamentId} onPick={setTournamentId}
                        options={tournaments.map((t) => ({ value: t.id, label: t.short_name || t.name }))} />
                </div>
                <ResultsHead count={profiles.length} label={profiles.length === 1 ? one : many}>
                    {(q || type || tournamentId) && (
                        <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => { setQ(''); setType(''); setTournamentId(''); }}>{copy.clear}</button>
                    )}
                </ResultsHead>
                {profiles.length === 0
                    ? <Empty icon="fas fa-search" title={copy.empty_title} text={copy.empty_text} />
                    : <Grid>{profiles.map((p) => <PartnerCard key={p.slug} profile={p} />)}</Grid>}
            </Section>
        </PublicPage>
    );
}

function PartnerCard({ profile }) {
    const tags = profile.service_tags || [];
    const pills = tags.slice(0, 3);
    if (tags.length > 3) pills.push(`+${tags.length - 3}`);

    return (
        <AccentCard
            LinkComponent={Link}
            href={route('partners.hub', profile.slug)}
            accent={profile.theme_accent || '#dc143c'}
            artwork={profile.logo_url ? { src: profile.logo_url, alt: profile.display_name } : undefined}
            status={profile.verification_status === 'verified' ? 'Verified' : undefined}
            eyebrow={profile.partner_type_label}
            title={profile.display_name}
            desc={profile.tagline}
            pills={pills}
            meta={[{ label: 'Listings', value: profile.listings_count }]}
            cta={{ label: 'Visit hub' }}
        />
    );
}
