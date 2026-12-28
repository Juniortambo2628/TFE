import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PublicPage from '@/Layouts/PublicPage';
import { ChipRow, Empty, Grid, ResultsHead, Section, to } from '@/Components/Public/Blocks';
import { ResourceCard } from '@/Components/Public/ResourceCard';

const options = (map) => Object.entries(map || {}).map(([value, label]) => ({ value, label }));

/** /learn: the library. The filters are in the address, so "the safeguarding ones" can be sent as a link. */
export default function LearnIndex({ resources = [], categories = {}, audiences = {}, filters = {}, hero }) {
    const copy = usePage().props.v2Pages.learn;
    const apply = (key) => (value) => {
        router.get(route('learn.index'), Object.fromEntries(Object.entries({ ...filters, [key]: value }).filter(([, v]) => v)), {
            preserveScroll: true, preserveState: true, replace: true,
        });
    };

    return (
        <PublicPage
            title="Learning Hub"
            accent="#15803d"
            hero={{ crumbs: [{ label: 'Learning Hub' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background }}
            closing={{ copy: copy.closing, primary: to('register.institution'), secondary: to('walkthrough', 'schools') }}
        >
            <Section id="library">
                <div className="grid gap-3">
                    <ChipRow label="Topic" options={options(categories)} value={filters.category} onPick={apply('category')} />
                    <ChipRow label="Who it's for" options={options(audiences)} value={filters.audience} onPick={apply('audience')} />
                </div>
                <ResultsHead count={resources.length} label={resources.length === 1 ? 'resource' : 'resources'}>
                    {(filters.category || filters.audience || filters.q) && <Link href={route('learn.index')} className="tfe-btn tfe-btn--sm" preserveScroll>Clear filters</Link>}
                </ResultsHead>
                {resources.length === 0
                    ? <Empty icon="fas fa-book-open" title="Nothing matches those filters" text="Try a different topic or audience. The library grows as partners publish." />
                    : <Grid>{resources.map((r) => <ResourceCard key={r.id} resource={r} />)}</Grid>}
            </Section>
        </PublicPage>
    );
}
