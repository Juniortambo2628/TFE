import React from 'react';
import { router, useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import CommentList, { ReplyBar } from '@/Components/Fan/CommentList';
import { Figures } from '@/Components/Common/RecordsPage';

/** One discussion of a tribe with every reply; the reply box is the card's foot. */
export default function TribePost({ tribe, post }) {
    const title = post.title || 'Discussion';
    const form = useForm({ content: '' });
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.tribes.posts.reply', [tribe.id, post.id]), { preserveScroll: true, onSuccess: () => form.reset() });
    };

    return (
        <FanLayout title={title}>
            <DashboardPage
                hero={{
                    title,
                    subtitle: `Started by ${post.author.name}, ${post.created_at}${post.is_pinned ? ' · Pinned' : ''}`,
                    breadcrumbs: [
                        { label: 'Tribes', href: route('fan.tribes', {}, false) },
                        { label: tribe.name, href: route('fan.tribes.show', tribe.id, false) },
                        { label: title },
                    ],
                }}
                summary={<Figures items={[{ label: 'Views', value: post.view_count }, { label: 'Replies', value: post.replies_count }]} />}
                toolbar={{ actions: [{ id: 'tribe', label: 'Back to the tribe', icon: 'fa-users', href: route('fan.tribes.show', tribe.id, false) }] }}
                card={{
                    title: 'Discussion',
                    footer: tribe.is_member
                        ? <ReplyBar form={form} onSubmit={send} label="Reply" />
                        : <span className="dash-note">Join this tribe to take part in the discussion.</span>,
                }}
            >
                <div className="dash-blocks">
                    <p className="dash-text">{post.content}</p>
                    <DashboardSection title="Replies">
                        <CommentList
                            comments={post.replies}
                            empty="No replies yet."
                            onDelete={(id) => router.delete(route('fan.tribes.replies.destroy', [tribe.id, id]), { preserveScroll: true })}
                        />
                    </DashboardSection>
                </div>
            </DashboardPage>
        </FanLayout>
    );
}
