import React from 'react';
import { usePoll } from '@inertiajs/react';
import { PillLink } from '@okjt/site';
import { PublicPostCard, TribeCard } from '@/Components/Landing/CommunityCards';
import { SkeletonCards } from '@/Components/Common/Skeleton';
import { Section, to } from '@/Components/Public/Blocks';

/**
 * Live public posts and tribes on the home page. Asks again every 60s while
 * the tab is in front: live without a socket server.
 */
export default function CommunityPreview({ copy, preview, posts = 4 }) {
    usePoll(60_000, { only: ['communityPreview'] }, { keepAlive: false });
    if (preview && !preview.posts?.length && !preview.tribes?.length) return null;

    return (
        <Section id="community" eyebrow={copy.eyebrow} title={copy.title} text={copy.text} actions={<PillLink to={to('community.tribes')} arrow>{copy.cta_label}</PillLink>}>
            {!preview ? <SkeletonCards count={3} /> : (
                <div className={`community-grid${preview.posts.length ? '' : ' community-grid--tribes-only'}`}>
                    {preview.posts.length > 0 && <div className="community-grid__posts">{preview.posts.slice(0, posts).map((p) => <PublicPostCard key={p.id} post={p} />)}</div>}
                    <aside className="community-grid__tribes" aria-label="Popular tribes">{preview.tribes.slice(0, 3).map((t) => <TribeCard key={t.slug} tribe={t} />)}</aside>
                </div>
            )}
        </Section>
    );
}
