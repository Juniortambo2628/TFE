import React, { useEffect, useRef, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import EmojiPicker from 'emoji-picker-react';
import FanLayout from '@/Layouts/FanLayout';
import AdPostCard from '@/Components/AdPostCard';
import ShareModal from '@/Components/ShareModal';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import ImageUpload from '@/Components/Common/ImageUpload';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import FeedPost from '@/Components/Fan/FeedPost';
import { DEFAULT_AVATAR } from '@/Components/Fan/CommentList';
import useUndoableRemoval from '@/hooks/useUndoableRemoval';

const FORM = 'feed-post-form';
// The feed takes GIFs too (the server's rule; never SVG).
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';

export default function Feed({ posts: allPosts, stats, trendingHashtags, feedAds = [], suggestedUsers = [], filter = 'latest' }) {
    const { user } = usePage().props.auth;
    // null: closed; { parent } : writing a post, or one more in the thread of `parent`
    const [writing, setWriting] = useState(null);
    const [sharing, setSharing] = useState(null);
    const { isHidden, remove } = useUndoableRemoval();
    const posts = (allPosts || []).filter((p) => !isHidden(p.id));

    const show = (key) => key !== filter && router.get(route('fan.feed'), { filter: key }, {
        preserveState: true, preserveScroll: true, replace: true, only: ['posts', 'filter'],
    });

    return (
        <FanLayout title="Social feed">
            <DashboardPage
                hero={{ title: 'Social feed', subtitle: 'What other fans are planning, asking and calling.', breadcrumbs: [{ label: 'Community' }, { label: 'Feed' }] }}
                summary={<Figures items={[
                    { label: 'Followers', value: stats.followers },
                    { label: 'Following', value: stats.following },
                    { label: 'Likes', value: stats.likes_received || 0 },
                    { label: 'My posts', value: stats.posts },
                ]} />}
                toolbar={{ actions: [
                    { id: 'post', label: 'New post', icon: 'fa-plus', variant: 'primary', onClick: () => setWriting({ parent: null }) },
                ] }}
                panel={{
                    id: 'feed',
                    title: 'Feed',
                    icon: 'fa-comments',
                    activeId: filter,
                    onChange: show,
                    items: [
                        { id: 'latest', label: 'Latest', icon: 'fa-clock' },
                        { id: 'trending', label: 'Trending', icon: 'fa-fire' },
                        { id: 'following', label: 'Following', icon: 'fa-user-group' },
                    ],
                    contentLabel: 'Who to follow',
                    contentIcon: 'fa-user-plus',
                    content: <Aside people={suggestedUsers} tags={trendingHashtags} />,
                }}
                card={{ flush: true }}
            >
                {posts.length ? posts.map((post, i) => {
                    // An ad after every fifth post, when there are any.
                    const ad = feedAds.length > 0 && i > 0 && i % 5 === 0 && feedAds[(i / 5 - 1) % feedAds.length];
                    return (
                        <React.Fragment key={post.id}>
                            {ad && <AdPostCard ad={ad} />}
                            <FeedPost
                                post={post}
                                mine={post.user.id === user.id}
                                onShare={setSharing}
                                onDelete={(id) => remove(id, { message: 'Post deleted', url: route('fan.feed.destroy', id) })}
                                onThread={(id) => setWriting({ parent: id })}
                            />
                        </React.Fragment>
                    );
                }) : filter === 'following' ? (
                    <EmptyRecords icon="fa-user-group" title="Nothing from your circle yet" body="Follow a few fans and their posts will show here." />
                ) : (
                    <EmptyRecords icon="fa-comments" title="No posts yet" body="Write the first one from the toolbar." />
                )}
            </DashboardPage>

            {writing && <PostDialog parent={writing.parent} onClose={() => setWriting(null)} />}
            {sharing && <ShareModal isOpen onClose={() => setSharing(null)} shareType="post" shareId={sharing.id} shareContent={sharing.content} />}
        </FanLayout>
    );
}

/** Under the feed's order in the side panel: who to follow, and what is talked about. */
function Aside({ people, tags }) {
    return (
        <div className="dash-blocks feed-panel">
            {people.length > 0 && (
                <DashboardSection title="Fans to follow">
                    <ul className="feed-connect">
                        {people.map((p) => (
                            <li key={p.id} className="feed-connect__row">
                                <Link href={route('fan.profile.user', p.id)} className="feed-connect__who">
                                    <img src={p.avatar || DEFAULT_AVATAR} alt="" />
                                    <span className="feed-connect__names">
                                        <span className="feed-connect__name">{p.name}</span>
                                    </span>
                                </Link>
                                <button type="button" className="tfe-btn tfe-btn--sm" aria-label={`Follow ${p.name}`} onClick={() => router.post(route('fan.follow.toggle', p.id), {}, { preserveScroll: true })}>
                                    Follow
                                </button>
                            </li>
                        ))}
                    </ul>
                </DashboardSection>
            )}
            {tags.length > 0 && (
                <DashboardSection title="Trending">
                    <ul className="feed-trending">
                        {tags.slice(0, 5).map((tag) => (
                            <li key={tag.id} className="feed-trending__row">
                                <span className="feed-trending__body">
                                    <span className="feed-trending__tag">#{tag.name}</span>
                                    <span className="feed-trending__count">{tag.count} {tag.count === 1 ? 'post' : 'posts'}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </DashboardSection>
            )}
        </div>
    );
}

function PostDialog({ parent, onClose }) {
    const form = useForm({ content: '', visibility: 'public', image: null, parent_post_id: parent });
    const [emoji, setEmoji] = useState(false);
    const box = useRef(null);
    useEffect(() => { box.current?.focus(); }, []);
    const { data, setData, errors, processing } = form;

    return (
        <TfeModal
            open
            onClose={onClose}
            label="Feed"
            title={parent ? 'Add to your thread' : 'New post'}
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={processing || !(data.content.trim() || data.image)}>
                        {processing ? 'Posting…' : 'Post'}
                    </button>
                </>
            )}
        >
            <form id={FORM} onSubmit={(e) => { e.preventDefault(); form.post(route('fan.feed.store'), { forceFormData: true, preserveScroll: true, onSuccess: onClose }); }}>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="feed-content">What&apos;s happening?</label>
                    <textarea id="feed-content" ref={box} className="tfe-textarea" rows={4} value={data.content} onChange={(e) => setData('content', e.target.value)} />
                    {errors.content && <p className="tfe-form-error">{errors.content}</p>}
                </div>
                <div className="tfe-form-field">
                    <button type="button" className="tfe-btn tfe-btn--sm" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}>
                        <i className="far fa-smile" aria-hidden="true" /> Emoji
                    </button>
                    {emoji && <EmojiPicker onEmojiClick={(e) => { setData('content', data.content + e.emoji); setEmoji(false); }} theme="dark" width="100%" height="320px" />}
                </div>
                <div className="tfe-form-field">
                    <ImageUpload compact accept={IMAGE_ACCEPT} hint="JPG, PNG, GIF or WebP, up to 10MB" label="Add a photo or GIF" onFile={(f) => setData('image', f)} onClear={() => setData('image', null)} />
                    {errors.image && <p className="tfe-form-error">{errors.image}</p>}
                </div>
                {!parent && (
                    <div className="tfe-form-field">
                        <label className="tfe-form-label" htmlFor="feed-visibility">Who can see it</label>
                        <select id="feed-visibility" className="tfe-select" value={data.visibility} onChange={(e) => setData('visibility', e.target.value)}>
                            <option value="public">Everyone</option>
                            <option value="friends">Friends (you follow each other)</option>
                            <option value="tribe">My tribes</option>
                        </select>
                    </div>
                )}
            </form>
        </TfeModal>
    );
}
