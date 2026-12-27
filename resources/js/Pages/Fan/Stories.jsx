import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import { FilePond, registerPlugin } from 'react-filepond';
import FilePondPluginImagePreview from 'filepond-plugin-image-preview';
import 'filepond/dist/filepond.min.css';
import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css';
import FanLayout from '@/Layouts/FanLayout';
import ShareModal from '@/Components/ShareModal';
import DashboardPage from '@/Components/Common/DashboardPage';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import CommentList, { DEFAULT_AVATAR } from '@/Components/Fan/CommentList';
import '../../../css/fan/stories.css';

registerPlugin(FilePondPluginImagePreview);

const SECONDS = 5;
const avatarOf = (person) => person?.avatar || DEFAULT_AVATAR;

/** Fans' pictures and clips of the last 24 hours, watched one after another. */
export default function Stories({ stories, myStories, storyAds = [] }) {
    const { user } = usePage().props.auth;
    const [scope, setScope] = useState('all');
    const [at, setAt] = useState(null); // { person, story }: what is being watched
    const [writing, setWriting] = useState(false);

    const mine = myStories.length ? [{ user: { id: user.id, name: user.name, avatar: user.avatar }, stories: myStories, has_unviewed: false }] : [];
    const others = stories.filter((g) => g.user.id !== user.id);
    const everyone = [...mine, ...others];
    const unseen = others.filter((g) => g.has_unviewed);
    const shown = { all: everyone, new: unseen, mine }[scope];
    const count = everyone.reduce((n, g) => n + g.stories.length, 0);

    return (
        <FanLayout title="Stories">
            <DashboardPage
                hero={{ title: 'Fan stories', subtitle: 'Pictures and clips from the last 24 hours.', breadcrumbs: [{ label: 'Community' }, { label: 'Stories' }] }}
                summary={<Figures items={[
                    { label: 'Stories', value: count },
                    { label: 'New to you', value: unseen.length },
                    { label: 'Mine', value: myStories.length },
                ]} />}
                toolbar={{ actions: [{ id: 'new', label: 'New story', icon: 'fa-camera', variant: 'primary', onClick: () => setWriting(true) }] }}
                panel={{
                    id: 'stories',
                    title: 'Stories',
                    icon: 'fa-circle-play',
                    activeId: scope,
                    onChange: setScope,
                    items: [
                        { id: 'all', label: 'Everyone', icon: 'fa-users', count: everyone.length },
                        { id: 'new', label: 'New to you', icon: 'fa-bolt', count: unseen.length },
                        { id: 'mine', label: 'Mine', icon: 'fa-user', count: myStories.length },
                    ],
                }}
            >
                {shown.length ? (
                    <div className="story-grid">
                        {shown.map((group) => (
                            <button
                                key={group.user.id}
                                type="button"
                                className={`story-item${group.has_unviewed ? ' has-unviewed' : ''}`}
                                onClick={() => setAt({ person: everyone.indexOf(group), story: 0 })}
                            >
                                <span className="story-avatar-wrapper"><img src={avatarOf(group.user)} alt="" className="story-avatar" /></span>
                                <span className="story-username">{group.user.id === user.id ? 'My story' : group.user.name}</span>
                                <small>{group.stories.length === 1 ? '1 story' : `${group.stories.length} stories`}</small>
                            </button>
                        ))}
                    </div>
                ) : scope === 'new' && everyone.length ? (
                    <EmptyRecords icon="fa-check" title="You are up to date" body="New stories show here as fans post them." />
                ) : (
                    <EmptyRecords icon="fa-camera" title="No stories right now" body="Share the first one from the toolbar. It stays up for 24 hours." />
                )}
            </DashboardPage>

            {at && <Viewer people={everyone} at={at} onMove={setAt} onClose={() => setAt(null)} me={user.id} ads={storyAds} />}
            {writing && <StoryDialog onClose={() => setWriting(false)} />}
        </FanLayout>
    );
}

/** The full-screen viewer. Each story runs for a few seconds, then the next; it waits while a dialog is open. */
function Viewer({ people, at, onMove, onClose, me, ads }) {
    const group = people[at.person];
    const story = group?.stories[at.story];
    const [progress, setProgress] = useState(0);
    const [replying, setReplying] = useState(false);
    const [sharing, setSharing] = useState(false);
    const close = useRef(null);
    const seenAds = useRef(new Set());
    const paused = replying || sharing;
    const ad = at.story % 3 === 0 ? ads[0] : null;

    const next = () => {
        if (at.story < group.stories.length - 1) onMove({ ...at, story: at.story + 1 });
        else if (people[at.person + 1]?.stories.length) onMove({ person: at.person + 1, story: 0 });
        else onClose();
    };
    const back = () => {
        if (at.story > 0) onMove({ ...at, story: at.story - 1 });
        else if (at.person > 0) onMove({ person: at.person - 1, story: people[at.person - 1].stories.length - 1 });
    };
    // The timer and the keys always call the latest of these.
    const act = useRef({});
    act.current = { next, back, onClose };

    useEffect(() => { setProgress(0); }, [story?.id]);
    useEffect(() => {
        if (!story || paused) return undefined;
        const tick = setInterval(() => setProgress((p) => Math.min(100, p + 100 / (SECONDS * 20))), 50);
        return () => clearInterval(tick);
    }, [story?.id, paused]);
    useEffect(() => { if (progress >= 100) act.current.next(); }, [progress]);

    useEffect(() => {
        if (story && !story.is_viewed && group.user.id !== me) {
            router.post(route('fan.stories.view', story.id), {}, { preserveScroll: true, preserveState: true, only: [] });
        }
    }, [story?.id]);
    useEffect(() => {
        if (!ad || seenAds.current.has(ad.id)) return;
        seenAds.current.add(ad.id);
        axios.post(route('fan.ads.impression', ad.id)).catch(() => {});
    }, [ad?.id]);

    useEffect(() => { close.current?.focus(); }, []);
    useEffect(() => {
        if (paused) return undefined;
        const keys = { Escape: 'onClose', ArrowRight: 'next', ArrowLeft: 'back' };
        const onKey = (e) => keys[e.key] && act.current[keys[e.key]]();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [paused]);

    if (!story) return null;
    return (
        <>
            {createPortal(
                <div className="story-viewer-overlay" role="dialog" aria-modal="true" aria-label={`${group.user.name}'s story`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
                    <div className="story-viewer">
                        <div className="story-progress-container" aria-hidden="true">
                            {group.stories.map((s, i) => (
                                <div key={s.id} className="story-progress-bar">
                                    <div className={`story-progress-fill${i < at.story ? ' completed' : ''}`} style={i === at.story ? { width: `${progress}%` } : undefined} />
                                </div>
                            ))}
                        </div>
                        <div className="story-header">
                            <div className="story-header-user">
                                <img src={avatarOf(group.user)} alt="" className="story-header-avatar" />
                                <span className="story-header-name">{group.user.name}</span>
                                <span className="story-header-time">{story.created_at}</span>
                            </div>
                            <div className="story-header-actions">
                                <button type="button" className="story-share-btn" aria-label="Share story" title="Share" onClick={() => setSharing(true)}><i className="far fa-share-square" aria-hidden="true" /></button>
                                <button type="button" className="story-close-btn" ref={close} aria-label="Close" title="Close" onClick={onClose}><i className="fas fa-times" aria-hidden="true" /></button>
                            </div>
                        </div>
                        <div className="story-content">
                            {story.media_type === 'video'
                                ? <video src={story.media_url} className="story-media" autoPlay muted playsInline />
                                : <img src={story.media_url} alt={story.caption || `A story by ${group.user.name}`} className="story-media" />}
                            {story.caption && <div className="story-caption">{story.caption}</div>}
                        </div>
                        <button type="button" className="story-nav-left" aria-label="Previous story" onClick={back} />
                        <button type="button" className="story-nav-right" aria-label="Next story" onClick={next} />
                        <div className="story-actions-bottom">
                            <button type="button" className="story-reply-btn" onClick={() => setReplying(true)}>
                                <i className="far fa-comment" aria-hidden="true" /> {story.reply_count > 0 ? `Replies (${story.reply_count})` : 'Reply'}
                            </button>
                        </div>
                    </div>
                    {ad && (
                        <button
                            type="button"
                            className="story-ad-card"
                            onClick={() => {
                                if (!ad.link_url) return;
                                axios.post(route('fan.ads.click', ad.id)).catch(() => {});
                                window.open(ad.link_url, '_blank', 'noopener');
                            }}
                        >
                            <span className="story-ad-badge">Sponsored</span>
                            {ad.image_url && <img src={ad.image_url} alt="" className="story-ad-image" />}
                            <span className="story-ad-content">
                                <strong className="story-ad-title">{ad.title}</strong>
                                {ad.description && <span className="story-ad-description">{ad.description}</span>}
                                {ad.partner_name && <span className="story-ad-partner">by {ad.partner_name}</span>}
                            </span>
                        </button>
                    )}
                </div>,
                document.body,
            )}
            {replying && <Replies story={story} onClose={() => setReplying(false)} />}
            {sharing && <ShareModal isOpen onClose={() => setSharing(false)} shareType="story" shareId={story.id} shareContent={story.caption || 'Shared story'} />}
        </>
    );
}

function Replies({ story, onClose }) {
    const [replies, setReplies] = useState(null);
    const form = useForm({ content: '' });
    const load = () => axios.get(route('fan.stories.replies', story.id)).then(({ data }) => setReplies(data)).catch(() => setReplies([]));
    useEffect(() => { load(); }, [story.id]);
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.stories.reply', story.id), { preserveScroll: true, preserveState: true, onSuccess: () => { form.reset(); load(); } });
    };
    return (
        <TfeModal
            open
            onClose={onClose}
            label="Story"
            title="Replies"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Close</button>
                    <button type="submit" form="story-reply-form" className="tfe-btn tfe-btn--filled" disabled={form.processing || !form.data.content.trim()}>{form.processing ? 'Sending…' : 'Reply'}</button>
                </>
            )}
        >
            {replies === null ? <p className="dash-note" role="status">Loading replies…</p> : <CommentList comments={replies} empty="No replies yet." />}
            <form id="story-reply-form" onSubmit={send}>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="story-reply">Your reply</label>
                    <textarea id="story-reply" className="tfe-textarea" rows={3} value={form.data.content} onChange={(e) => form.setData('content', e.target.value)} />
                    {form.errors.content && <p className="tfe-form-error">{form.errors.content}</p>}
                </div>
            </form>
        </TfeModal>
    );
}

function StoryDialog({ onClose }) {
    const { data, setData, post, processing, errors } = useForm({ media: null, caption: '' });
    return (
        <TfeModal
            open
            onClose={onClose}
            label="Stories"
            title="New story"
            subheading="It stays up for 24 hours."
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form="story-create-form" className="tfe-btn tfe-btn--filled" disabled={processing || !data.media}>{processing ? 'Posting…' : 'Share story'}</button>
                </>
            )}
        >
            <form id="story-create-form" onSubmit={(e) => { e.preventDefault(); post(route('fan.stories.store'), { forceFormData: true, onSuccess: onClose }); }}>
                <div className="tfe-form-field">
                    <FilePond
                        files={data.media ? [data.media] : []}
                        onupdatefiles={(items) => setData('media', items[0]?.file || null)}
                        allowMultiple={false}
                        maxFiles={1}
                        acceptedFileTypes={['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/mov', 'video/avi']}
                        labelIdle='Drop a picture or clip here, or <span class="filepond--label-action">browse</span>'
                        server={null}
                        instantUpload={false}
                    />
                    {errors.media && <p className="tfe-form-error">{errors.media}</p>}
                </div>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="story-caption">Caption (optional)</label>
                    <textarea id="story-caption" className="tfe-textarea" rows={3} maxLength={500} value={data.caption} onChange={(e) => setData('caption', e.target.value)} />
                </div>
            </form>
        </TfeModal>
    );
}
