import React from 'react';
import { usePage } from '@inertiajs/react';
import PublicPage from '@/Layouts/PublicPage';
import { PublicPostCard, TribeCard } from '@/Components/Landing/CommunityCards';
import { Empty, Section, to } from '@/Components/Public/Blocks';
import { PLANNER_PATH } from '@/lib/siteKit';

/** /tribes: the public directory. Joining asks for an account. */
export default function Tribes({ hero, tribes = [], posts = [] }) {
    const copy = usePage().props.v2Pages.tribes;

    return (
        <PublicPage
            title="Tribes"
            hero={{ crumbs: [{ label: 'Tribes' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background }}
            sections={posts.length ? [{ id: 'tribes', label: 'Tribes' }, { id: 'posts', label: 'Latest from fans' }] : []}
            closing={{ copy: copy.closing, primary: to('register'), secondary: PLANNER_PATH }}
        >
            <Section id="tribes" eyebrow="Tribes" title={`${tribes.length} ${tribes.length === 1 ? 'tribe' : 'tribes'} to join`}>
                {tribes.length === 0
                    ? <Empty icon="fas fa-layer-group" title="No tribes yet" text="Sign up and start the first one for this tournament." />
                    : <div className="community-tribe-grid">{tribes.map((t) => <TribeCard key={t.slug} tribe={t} />)}</div>}
            </Section>
            {posts.length > 0 && (
                <Section id="posts" eyebrow="Community" title="Latest from fans">
                    <div className="community-grid__posts community-grid__posts--wide">{posts.map((p) => <PublicPostCard key={p.id} post={p} />)}</div>
                </Section>
            )}
        </PublicPage>
    );
}
