import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import useUndoableRemoval from '@/hooks/useUndoableRemoval';
import '../../../css/fan/fan-pages.css';

/** Messages and announcements: pick one in the side panel, read it in the card. */
export default function Communication({ announcements = [], messages: allMessages = [] }) {
    const { isHidden, remove } = useUndoableRemoval();
    const [search, setSearch] = useState('');
    const messages = allMessages.filter((m) => !isHidden(m.id));
    const all = [
        ...messages.map((m) => ({ ...m, key: `m${m.id}`, title: m.subject, from: m.sender, isMessage: true })),
        ...announcements.map((a) => ({ ...a, key: `a${a.id}`, from: 'TFE' })),
    ];
    const [openKey, setOpenKey] = useState(null);
    const open = all.find((x) => x.key === openKey) || all[0];
    const q = search.trim().toLowerCase();
    const shown = all.filter((x) => !q || `${x.title} ${x.from} ${x.content}`.toLowerCase().includes(q));

    const pick = (key) => {
        setOpenKey(key);
        const item = all.find((x) => x.key === key);
        // Opening a message is reading it.
        if (item?.isMessage && !item.is_read) {
            router.post(route('fan.communication.read', item.id), {}, { preserveScroll: true, preserveState: true, async: true });
        }
    };

    return (
        <FanLayout title="Messages">
            <DashboardPage
                hero={{ title: 'Messages', subtitle: 'Messages to you, and announcements to everyone.', breadcrumbs: [{ label: 'Messages' }] }}
                summary={<Figures items={[
                    { label: 'Not read', value: messages.filter((m) => !m.is_read).length },
                    { label: 'Messages', value: messages.length },
                    { label: 'Announcements', value: announcements.length },
                ]} />}
                toolbar={{
                    search: { value: search, onChange: setSearch, placeholder: 'Search messages' },
                    actions: [{
                        id: 'delete',
                        label: 'Delete message',
                        icon: 'fa-trash',
                        variant: 'danger',
                        hidden: !open?.isMessage,
                        onClick: () => { remove(open.id, { message: 'Message deleted', url: route('fan.communication.delete', open.id) }); setOpenKey(null); },
                    }],
                }}
                panel={{
                    id: 'inbox',
                    title: 'Inbox',
                    icon: 'fa-inbox',
                    items: shown.map((x) => ({
                        id: x.key,
                        label: x.title,
                        description: x.isMessage ? `${x.from} · ${x.created_at}` : x.created_at,
                        icon: x.isMessage ? 'fa-envelope' : 'fa-bullhorn',
                        group: x.isMessage ? 'Messages' : 'Announcements',
                        dot: x.isMessage && !x.is_read,
                    })),
                    activeId: open?.key,
                    onChange: pick,
                    content: shown.length ? undefined : <p className="dash-note">{all.length ? 'Nothing matches your search.' : 'New messages are listed here.'}</p>,
                }}
                card={{ title: open?.title || 'Messages', description: open && `From ${open.from} · ${open.created_at}` }}
            >
                {!open && <EmptyRecords icon="fa-inbox" title="No messages yet" body="Messages from partners and announcements appear here." />}
                {open?.shared_story && <Shared kind="story" by={open.shared_story.user} text={open.shared_story.caption} media={open.shared_story.media_url} video={open.shared_story.media_type === 'video'} />}
                {open?.shared_post && <Shared kind="post" by={open.shared_post.user} text={open.shared_post.content} media={open.shared_post.image_url} />}
                {open?.content && <p className="dash-text">{open.content}</p>}
            </DashboardPage>
        </FanLayout>
    );
}

/** A story or a post someone sent along. */
function Shared({ kind, by, text, media, video }) {
    return (
        <div className="dash-shared-embed mb-4">
            <div className="dash-shared-embed__head">
                <img src={by.avatar || '/assets/img/avatars/default-avatar.png'} alt="" className="dash-avatar dash-avatar-sm" />
                <div className="text-white font-bold">{by.name}’s {kind}</div>
            </div>
            <div className="dash-shared-embed__body">
                {media && (
                    <div className="dash-shared-embed__media">
                        {video ? <video src={media} controls /> : <img src={media} alt={`The ${kind} ${by.name} shared`} />}
                    </div>
                )}
                {text && <div className="dash-shared-embed__text">{text}</div>}
            </div>
        </div>
    );
}
