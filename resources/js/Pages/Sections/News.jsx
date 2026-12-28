import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import PublicPage from '@/Layouts/PublicPage';
import { SkeletonCards } from '@/Components/Common/Skeleton';
import { CARD, Empty, Grid, Section, to } from '@/Components/Public/Blocks';
import { PLANNER_PATH } from '@/lib/siteKit';

/**
 * /news: headlines for the tournament's category (`news.index`), each opening
 * on the publisher's site. With no feed configured it says so. Words: `pages.news`.
 */
export default function News({ hero }) {
    const { v2Pages, tournament } = usePage().props;
    const copy = v2Pages.news;
    const [articles, setArticles] = useState(null);
    const category = tournament?.default_news_category || 'general';

    useEffect(() => {
        let live = true;
        fetch(`${route('news.index')}?category=${encodeURIComponent(category)}`)
            .then((r) => r.json())
            .then((d) => { if (live) setArticles(d.articles || []); })
            .catch(() => { if (live) setArticles([]); });
        return () => { live = false; };
    }, [category]);

    return (
        <PublicPage
            title="News"
            hero={{ crumbs: [{ label: 'News' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background }}
            closing={{ copy: copy.closing, primary: PLANNER_PATH, secondary: to('partners.index') }}
        >
            <Section id="headlines">
                <p className="mb-8 max-w-2xl text-soft">{copy.intro}</p>
                {articles === null ? <SkeletonCards count={3} /> : articles.length === 0 ? <Empty icon="fas fa-newspaper" title={copy.empty} /> : (
                    <Grid>
                        {articles.map((a) => (
                            <a key={a.url || a.title} href={a.url} target="_blank" rel="noopener noreferrer" className={`${CARD} group flex flex-col overflow-hidden transition-colors hover:border-line-strong`}>
                                <img src={a.image || '/assets/img/backdrops/night-stadium.jpg'} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                                <span className="flex flex-1 flex-col gap-2 p-6">
                                    <span className="text-xs text-soft">{[a.source, a.date].filter(Boolean).join(' · ')}</span>
                                    <span className="font-display text-xl leading-snug text-ink group-hover:underline">{a.title}</span>
                                    {a.excerpt && <span className="line-clamp-3 text-sm text-soft">{a.excerpt}</span>}
                                </span>
                            </a>
                        ))}
                    </Grid>
                )}
            </Section>
        </PublicPage>
    );
}
