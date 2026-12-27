import React, { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import ShareModal from '@/Components/ShareModal';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, RecordList } from '@/Components/Common/DashboardBlocks';
import CommentList, { ReplyBar } from '@/Components/Fan/CommentList';
import FeedPost from '@/Components/Fan/FeedPost';

/** One post with its thread, its comments and who liked it. */
export default function PostDetail({ post, comments, likers, threadReplies = [] }) {
    const { user } = usePage().props.auth;
    const [sharing, setSharing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const mine = post.user.id === user.id;
    const form = useForm({ content: '' });
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.feed.comment', post.id), { preserveScroll: true, onSuccess: () => form.reset() });
    };

    return (
        <FanLayout title="Post">
            <DashboardPage
                hero={{ title: 'Post', subtitle: `By ${post.user.name}, ${post.created_at}`, breadcrumbs: [{ label: 'Feed', href: route('fan.feed', {}, false) }, { label: 'Post' }] }}
                toolbar={{ actions: [
                    { id: 'feed', label: 'Back to the feed', icon: 'fa-comments', href: route('fan.feed', {}, false) },
                    { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', hidden: !mine, onClick: () => setDeleting(true) },
                ] }}
                card={{ title: 'Post and comments', footer: <ReplyBar form={form} onSubmit={send} label="Comment" placeholder="Write a comment…" /> }}
            >
                <div className="dash-blocks">
                    <FeedPost post={post} mine={mine} single onShare={() => setSharing(true)} />
                    {threadReplies.length > 0 && (
                        <DashboardSection title="More in this thread"><CommentList comments={threadReplies} /></DashboardSection>
                    )}
                    <DashboardSection title="Comments" note={comments.length || undefined}>
                        <CommentList comments={comments} empty="No comments yet. Write the first one below." />
                    </DashboardSection>
                    {likers.length > 0 && (
                        <DashboardSection title="Liked by">
                            <RecordList rows={likers.map((l) => ({ id: l.id, href: route('fan.profile.user', l.id), icon: 'fa-heart', title: l.name }))} />
                        </DashboardSection>
                    )}
                </div>
            </DashboardPage>
            {sharing && <ShareModal isOpen onClose={() => setSharing(false)} shareType="post" shareId={post.id} shareContent={post.content || 'Shared post'} />}
            <ConfirmationDialog
                open={deleting}
                onOpenChange={setDeleting}
                title="Delete this post?"
                description="Its comments go with it. This cannot be undone."
                onConfirm={() => router.delete(route('fan.feed.destroy', post.id), { onSuccess: () => router.visit(route('fan.feed')) })}
                confirmText="Delete"
                variant="destructive"
            />
        </FanLayout>
    );
}
