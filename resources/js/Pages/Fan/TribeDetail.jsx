import React, { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import CommentList, { ReplyBar } from '@/Components/Fan/CommentList';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import TfeModal from '@/Components/Common/TfeModal';
import '../../../css/fan/tribes.css';
import { PRIVACY, PRIVACY_OPTIONS } from './Tribes';

const SETTINGS = 'tribe-settings';
const TOPIC = 'tribe-topic';

export default function TribeDetail({ tribe, members, posts, joinRequests = [] }) {
    const privacy = PRIVACY[tribe.privacy] || PRIVACY.public;
    const [writing, setWriting] = useState(false);
    // { title, description, confirmText, url, method } of the thing being confirmed
    const [asking, setAsking] = useState(null);

    const settings = useForm({ name: tribe.name, description: tribe.description || '', privacy: tribe.privacy, banner: null, avatar: null });
    const save = (e) => {
        e.preventDefault();
        // PUT cannot carry a file, so it goes up as a POST that says it is one.
        settings.transform(({ banner, avatar, ...d }) => ({ ...d, _method: 'put', ...(banner && { banner }), ...(avatar && { avatar }) }));
        settings.post(route('fan.tribes.update', tribe.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                const saved = { ...settings.data, banner: null, avatar: null };
                settings.setDefaults(saved);
                settings.setData(saved);
            },
        });
    };

    const act = (name, params) => router.post(route(name, params), {}, { preserveScroll: true });
    const run = () => {
        const options = { preserveScroll: true, onFinish: () => setAsking(null) };
        return asking.method === 'delete' ? router.delete(asking.url, options) : router.post(asking.url, {}, options);
    };

    return (
        <FanLayout title={tribe.name}>
            <DashboardPage
                hero={{
                    title: tribe.name,
                    subtitle: tribe.description || `${privacy.label} tribe`,
                    breadcrumbs: [{ label: 'Tribes', href: route('fan.tribes', {}, false) }, { label: tribe.name }],
                }}
                summary={<Figures items={[
                    { label: 'Members', value: tribe.member_count },
                    { label: 'Discussions', value: tribe.posts_count },
                    { label: 'Views', value: tribe.view_count },
                ]} />}
                toolbar={{
                    actions: [
                        { id: 'write', label: 'New discussion', icon: 'fa-plus', variant: 'primary', hidden: !tribe.is_member, onClick: () => setWriting(true) },
                        {
                            id: 'join',
                            label: tribe.privacy === 'private' ? 'Ask to join' : 'Join tribe',
                            icon: 'fa-sign-in-alt',
                            variant: 'primary',
                            hidden: tribe.is_member || tribe.privacy === 'invite_only',
                            onClick: () => act('fan.tribes.join', tribe.id),
                        },
                        {
                            id: 'leave',
                            label: 'Leave',
                            icon: 'fa-sign-out-alt',
                            hidden: !tribe.is_member,
                            onClick: () => setAsking({
                                title: `Leave ${tribe.name}?`,
                                description: 'You will lose access to member-only discussions.',
                                confirmText: 'Leave',
                                method: 'post',
                                url: route('fan.tribes.leave', tribe.id),
                            }),
                        },
                    ],
                }}
                sectionsTitle="Tribe"
                sections={[
                    {
                        id: 'discussions',
                        label: 'Discussions',
                        icon: 'fa-comments',
                        count: tribe.posts_count,
                        render: () => <Discussions tribe={tribe} posts={posts} act={act} ask={setAsking} />,
                    },
                    {
                        id: 'members',
                        label: 'Members',
                        icon: 'fa-users',
                        count: tribe.member_count,
                        render: () => <Members tribe={tribe} members={members} act={act} ask={setAsking} />,
                    },
                    tribe.is_admin && {
                        id: 'requests',
                        label: 'Join requests',
                        icon: 'fa-user-clock',
                        badge: joinRequests.length || undefined,
                        render: () => <Requests tribe={tribe} requests={joinRequests} act={act} />,
                    },
                    {
                        id: 'about',
                        label: 'About',
                        icon: 'fa-circle-info',
                        render: () => (
                            <>
                                <p className="dash-text">{tribe.description || 'No description yet.'}</p>
                                <FactList facts={[
                                    ['Privacy', `${privacy.label}: ${privacy.blurb.toLowerCase()}`],
                                    ['Founded by', tribe.creator?.name],
                                    ['Created', tribe.created_at],
                                ]} />
                            </>
                        ),
                    },
                    tribe.is_admin && {
                        id: 'settings',
                        label: 'Settings',
                        icon: 'fa-gear',
                        actions: tribe.is_owner && (
                            <button
                                type="button"
                                className="tfe-btn tfe-btn--sm"
                                onClick={() => setAsking({
                                    title: `Delete ${tribe.name}?`,
                                    description: 'Every discussion, reply and membership goes with it. This cannot be undone.',
                                    confirmText: 'Delete tribe',
                                    method: 'delete',
                                    url: route('fan.tribes.destroy', tribe.id),
                                })}
                            >
                                <i className="fas fa-trash" aria-hidden="true" /> Delete tribe
                            </button>
                        ),
                        render: () => (
                            <form id={SETTINGS} onSubmit={save}>
                                <FieldGrid form={settings} prefix="tribe" fields={[
                                    { name: 'name', label: 'Tribe name', required: true },
                                    { name: 'privacy', label: 'Privacy', type: 'select', options: PRIVACY_OPTIONS },
                                    { name: 'description', label: 'Description', type: 'textarea', rows: 4, wide: true },
                                    { name: 'banner', label: 'Cover', type: 'image', current: tribe.banner, hint: '1200×400 is best, up to 4MB' },
                                    { name: 'avatar', label: 'Badge', type: 'image', current: tribe.avatar, hint: 'Square, up to 2MB' },
                                ]} />
                            </form>
                        ),
                        footer: <SaveBar form={SETTINGS} processing={settings.processing} dirty={settings.isDirty} />,
                    },
                ].filter(Boolean)}
            />

            {writing && <TopicDialog tribe={tribe} onClose={() => setWriting(false)} />}
            <ConfirmationDialog
                open={!!asking}
                onOpenChange={(open) => !open && setAsking(null)}
                title={asking?.title}
                description={asking?.description}
                confirmText={asking?.confirmText}
                onConfirm={run}
                variant="destructive"
            />
        </FanLayout>
    );
}

function Discussions({ tribe, posts, act, ask }) {
    if (!posts.length) {
        return <EmptyRecords icon="fa-comments" title="No discussions yet" body={tribe.is_member ? 'Start the first one from the toolbar.' : 'Join the tribe to start one.'} />;
    }
    return (
        <ul className="tribe-threads">
            {posts.map((post) => (
                <li key={post.id} className="tribe-thread">
                    <div className="tribe-thread__head">
                        <div className="tribe-thread__heading">
                            {post.is_pinned && <Pill tone="pending"><i className="fas fa-thumbtack" aria-hidden="true" /> Pinned</Pill>}
                            <Link href={route('fan.tribes.posts.show', [tribe.id, post.id])} className="tribe-thread__title">{post.title || 'Discussion'}</Link>
                            <span className="tribe-thread__byline">by {post.author.name} · {post.created_at}</span>
                        </div>
                        <div className="tribe-thread__tools">
                            <span className="tribe-thread__counts">{post.view_count} views · {post.replies_count} replies</span>
                            {tribe.is_admin && (
                                <button
                                    type="button"
                                    className={`tfe-btn tfe-btn--sm tfe-btn--icon${post.is_pinned ? ' is-active' : ''}`}
                                    onClick={() => act('fan.tribes.posts.pin', [tribe.id, post.id])}
                                    aria-label={post.is_pinned ? 'Unpin discussion' : 'Pin discussion'}
                                    title={post.is_pinned ? 'Unpin' : 'Pin'}
                                >
                                    <i className="fas fa-thumbtack" aria-hidden="true" />
                                </button>
                            )}
                            {post.can_delete && (
                                <button
                                    type="button"
                                    className="tfe-btn tfe-btn--sm tfe-btn--icon"
                                    onClick={() => ask({
                                        title: 'Delete this discussion?',
                                        description: 'It goes with all of its replies. This cannot be undone.',
                                        confirmText: 'Delete',
                                        method: 'delete',
                                        url: route('fan.tribes.posts.destroy', [tribe.id, post.id]),
                                    })}
                                    aria-label="Delete discussion"
                                    title="Delete"
                                >
                                    <i className="fas fa-trash" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    </div>
                    <p className="tribe-thread__body">{post.content}</p>
                    {post.replies.length > 0 && (
                        <CommentList
                            comments={post.replies}
                            onDelete={(id) => router.delete(route('fan.tribes.replies.destroy', [tribe.id, id]), { preserveScroll: true })}
                        />
                    )}
                    {post.replies_count > post.replies.length && (
                        <Link href={route('fan.tribes.posts.show', [tribe.id, post.id])} className="tribe-thread__more">Read all {post.replies_count} replies</Link>
                    )}
                    {tribe.is_member && <Reply tribe={tribe} post={post} />}
                </li>
            ))}
        </ul>
    );
}

/** The reply box of one discussion, opened by its button. */
function Reply({ tribe, post }) {
    const [open, setOpen] = useState(false);
    const form = useForm({ content: '' });
    if (!open) {
        return (
            <button type="button" className="tfe-btn tfe-btn--sm tribe-thread__reply-cta" onClick={() => setOpen(true)}>
                <i className="fas fa-reply" aria-hidden="true" /> Reply
            </button>
        );
    }
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.tribes.posts.reply', [tribe.id, post.id]), { preserveScroll: true, onSuccess: () => { form.reset(); setOpen(false); } });
    };
    return <ReplyBar form={form} onSubmit={send} />;
}

function Members({ tribe, members, act, ask }) {
    return (
        <ul className="tribe-members">
            {members.map((m) => (
                <li key={m.id} className="tribe-member">
                    <div className="tribe-member__who">
                        <span className="tribe-member__name">{m.name}</span>
                        <span className="tribe-member__joined">Joined {m.joined_at}</span>
                    </div>
                    <div className="tribe-member__tools">
                        {m.is_owner ? <Pill tone="upcoming">Owner</Pill> : m.role === 'admin' && <Pill tone="approved">Admin</Pill>}
                        {tribe.is_admin && !m.is_owner && (
                            <>
                                <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => act('fan.tribes.members.toggle-role', [tribe.id, m.id])}>
                                    {m.role === 'admin' ? 'Remove as admin' : 'Make admin'}
                                </button>
                                <button
                                    type="button"
                                    className="tfe-btn tfe-btn--sm"
                                    aria-label={`Remove ${m.name}`}
                                    onClick={() => ask({
                                        title: `Remove ${m.name}?`,
                                        description: "They will lose access to this tribe's discussions. They can rejoin if the tribe is public.",
                                        confirmText: 'Remove',
                                        method: 'delete',
                                        url: route('fan.tribes.members.remove', [tribe.id, m.id]),
                                    })}
                                >
                                    Remove
                                </button>
                            </>
                        )}
                    </div>
                </li>
            ))}
        </ul>
    );
}

function Requests({ tribe, requests, act }) {
    if (!requests.length) return <EmptyRecords icon="fa-user-clock" title="No requests" body="Fans who ask to join a private tribe are listed here." />;
    return (
        <ul className="tribe-requests">
            {requests.map((r) => (
                <li key={r.id} className="tribe-request">
                    <div className="tribe-request__who"><strong>{r.user.name}</strong><span>{r.created_at}</span></div>
                    {r.message && <p className="tribe-request__msg">“{r.message}”</p>}
                    <div className="tribe-request__actions">
                        <button type="button" className="tfe-btn tfe-btn--sm tfe-btn--filled" onClick={() => act('fan.tribes.requests.approve', [tribe.id, r.id])}>Approve</button>
                        <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => act('fan.tribes.requests.reject', [tribe.id, r.id])}>Decline</button>
                    </div>
                </li>
            ))}
        </ul>
    );
}

function TopicDialog({ tribe, onClose }) {
    const form = useForm({ title: '', content: '' });
    return (
        <TfeModal
            open
            onClose={onClose}
            label={tribe.name}
            title="New discussion"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form={TOPIC} className="tfe-btn tfe-btn--filled" disabled={form.processing}>{form.processing ? 'Posting…' : 'Post'}</button>
                </>
            )}
        >
            <form id={TOPIC} onSubmit={(e) => { e.preventDefault(); form.post(route('fan.tribes.posts.store', tribe.id), { preserveScroll: true, onSuccess: onClose }); }}>
                <FieldGrid form={form} prefix="topic" columns={1} fields={[
                    { name: 'title', label: 'Title (optional)', placeholder: 'What is this about?' },
                    { name: 'content', label: 'Message', type: 'textarea', rows: 5, required: true },
                ]} />
            </form>
        </TfeModal>
    );
}
