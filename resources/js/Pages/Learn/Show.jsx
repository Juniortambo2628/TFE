import React from 'react';
import { usePage } from '@inertiajs/react';
import { Chip } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import PoweredByBadge from '@/Components/Common/PoweredByBadge';
import { CARD, Grid, Section, to } from '@/Components/Public/Blocks';
import { ResourceCard } from '@/Components/Public/ResourceCard';

/** /learn/{slug}: one resource, then others on the same topic. */
export default function LearnShow({ resource: r, related = [] }) {
    const { v2Pages, publicImages } = usePage().props;
    const facts = [`For ${r.audience_label}`, r.level_label, r.read_minutes && `${r.read_minutes} min read`].filter(Boolean);

    return (
        <PublicPage
            title={r.title}
            accent={r.publisher?.theme_accent || '#15803d'}
            hero={{
                crumbs: [{ label: 'Learning Hub', href: route('learn.index') }, { label: r.title }],
                eyebrow: r.category_label,
                title: r.title,
                lead: r.summary,
                background: r.hero_image || publicImages?.learn || '/assets/img/backdrops/field-night.jpg',
                extra: <div className="flex flex-wrap gap-2">{facts.map((f) => <Chip key={f}>{f}</Chip>)}</div>,
            }}
            closing={{ copy: v2Pages.learn.closing, primary: to('register.institution'), secondary: to('walkthrough', 'schools') }}
        >
            <Section id="resource">
                <div className="mx-auto max-w-3xl">
                    {r.publisher && <div className="mb-6"><PoweredByBadge publisher={r.publisher} /></div>}
                    {/* Partner-authored: text, never HTML. */}
                    {r.body && (
                        <div className={`${CARD} space-y-5 p-6 text-body sm:p-10 sm:text-lg`}>
                            {r.body.split(/\n{2,}/).map((para, i) => <p key={i} className="whitespace-pre-line leading-relaxed">{para}</p>)}
                        </div>
                    )}
                    <div className="mt-6 flex flex-wrap gap-2">
                        {r.external_url && <a href={r.external_url} target="_blank" rel="noopener noreferrer" className="tfe-btn tfe-btn--filled"><i className="fas fa-play" aria-hidden="true"></i> Watch</a>}
                        {r.file_url && <a href={r.file_url} target="_blank" rel="noopener noreferrer" className="tfe-btn"><i className="fas fa-file-arrow-down" aria-hidden="true"></i> Download</a>}
                        {r.program && <a href={route('learn.index')} className="tfe-btn"><i className="fas fa-graduation-cap" aria-hidden="true"></i> Part of {r.program.name}</a>}
                    </div>
                </div>
            </Section>
            {related.length > 0 && (
                <Section id="related" title={`More on ${r.category_label.toLowerCase()}`}>
                    <Grid>{related.map((o) => <ResourceCard key={o.id} resource={o} />)}</Grid>
                </Section>
            )}
        </PublicPage>
    );
}
