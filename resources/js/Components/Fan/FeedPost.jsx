import React from 'react';
import { Link, router } from '@inertiajs/react';
import { DEFAULT_AVATAR } from '@/Components/Fan/CommentList';
import '../../../css/fan/feed.css';

export const handleOf = (name) => `@${String(name || '').replace(/\s+/g, '').toLowerCase()}`;

function Action({ icon, label, count, on, onClick }) {
    return (
        <button type="button" className={`action-item${on ? ' liked' : ''}`} onClick={onClick} aria-label={label} title={label}>
            <i className={icon} aria-hidden="true" />
            {count > 0 && <span>{count}</span>}
        </button>
    );
}

/**
 * One post of the feed, the same in the list and on its own page (`single`).
 * `onShare(post)`, and on the fan's own posts `onDelete(id)` and `onThread(id)`.
 */
export default function FeedPost({ post, mine, single = false, onShare, onDelete, onThread }) {
    const page = route('fan.feed.post.show', post.id);
    const send = (name) => router.post(route(name, post.id), {}, { preserveScroll: true });
    return (
        <article className={`feed-post${single ? ' feed-post--single' : ''}`}>
            <Link href={route('fan.profile.user', post.user.id)} className="post-avatar" aria-label={`${post.user.name}'s profile`}>
                <img src={post.user.avatar || DEFAULT_AVATAR} alt="" />
            </Link>
            <div className="post-content">
                <div className="post-header">
                    <div className="post-author-info">
                        <Link href={route('fan.profile.user', post.user.id)} className="author-name">{post.user.name}</Link>
                        <span className="author-handle">{handleOf(post.user.name)}</span>
                        <span className="post-dot" aria-hidden="true">·</span>
                        {single ? <span className="post-time">{post.created_at}</span> : <Link href={page} className="post-time">{post.created_at}</Link>}
                    </div>
                    {mine && onDelete && (
                        <button type="button" className="tfe-btn tfe-btn--sm tfe-btn--icon" aria-label="Delete post" title="Delete" onClick={() => onDelete(post.id)}>
                            <i className="fas fa-trash" aria-hidden="true" />
                        </button>
                    )}
                </div>
                <div className="post-text">{post.content}</div>
                {post.image_url && <div className="post-image-container"><img src={post.image_url} alt="" className="post-image" loading="lazy" /></div>}
                {post.thread_replies?.length > 0 && (
                    <div className="thread-replies-preview">
                        {post.thread_replies.map((r) => (
                            <div key={r.id} className="thread-reply-item">
                                <img src={r.user.avatar || DEFAULT_AVATAR} alt="" className="thread-reply-avatar" />
                                <div className="thread-reply-content">
                                    <span className="thread-reply-author">{r.user.name}</span>
                                    <span className="thread-reply-text">{r.content}</span>
                                    {r.image_url && <img src={r.image_url} alt="" className="thread-reply-image" loading="lazy" />}
                                </div>
                            </div>
                        ))}
                        {post.thread_reply_count > 2 && <Link href={page} className="thread-reply-more">View {post.thread_reply_count - 2} more</Link>}
                    </div>
                )}
                <div className="post-actions">
                    {!single && <Action icon="far fa-comment" label="Comment" count={post.comment_count} onClick={() => router.visit(page)} />}
                    {post.can_share && <Action icon="fas fa-retweet" label="Repost" count={post.share_count} onClick={() => send('fan.feed.repost')} />}
                    <Action icon={`${post.is_liked ? 'fas' : 'far'} fa-heart`} label={post.is_liked ? 'Unlike' : 'Like'} count={post.like_count} on={post.is_liked} onClick={() => send('fan.feed.like')} />
                    {post.can_share && <Action icon="far fa-share-square" label="Share" onClick={() => onShare(post)} />}
                    {mine && onThread && <Action icon="fas fa-comments" label="Add to your thread" count={post.thread_reply_count} onClick={() => onThread(post.id)} />}
                </div>
            </div>
        </article>
    );
}
