import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell, Pill } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import TfeModal from '@/Components/Common/TfeModal';
import useListQuery from '@/hooks/useListQuery';
import { formatDateTime, formatNumber } from '@/lib/utils';

/** A box's rows come from one of two tables, whose ids overlap. */
const keyOf = (m) => `${m.source}-${m.id}`;
const paths = (m) => (m.source === 'internal'
    ? { read: route('admin.messages.internal.read', m.id), remove: route('admin.messages.internal.destroy', m.id) }
    : { read: route('admin.messages.read', m.id), remove: route('admin.messages.destroy', m.id) });

const COLUMNS = [
    { id: 'subject', label: 'Message', primary: true, render: (m) => <NameCell name={m.subject} sub={m.body} icon={m.source === 'notification' ? 'fa-bell' : 'fa-envelope'} /> },
    { id: 'person', label: 'Person', width: '11rem', render: (m) => m.person },
    { id: 'date', label: 'Date', width: '12rem', render: (m) => formatDateTime(m.created_at) },
    { id: 'status', label: 'Status', width: '6.5rem', phone: true, render: (m) => <Pill tone={m.is_read ? 'concluded' : 'info'}>{m.is_read ? 'Read' : 'New'}</Pill> },
];

/** What people wrote to TFE, what this admin sent, and their notifications. */
export default function Messages({ messages, box = 'inbox', stats = {}, filters }) {
    const list = useListQuery('admin.messages', filters);
    const [reading, setReading] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const canChange = (m) => m.source !== 'notification';

    const markRead = (m) => router.put(paths(m).read, {}, { preserveScroll: true, preserveState: true });
    const open = (m) => {
        setReading(m);
        if (!m.is_read && canChange(m)) markRead(m);
    };

    return (
        <AdminLayout title="Messages">
            <CommentedRecords
                on="messages"
                canComment={(m) => m.source === 'external'}
                hero={{ title: 'Messages', subtitle: 'What people wrote to TFE, and your notifications.', breadcrumbs: [{ label: 'Messages' }] }}
                label="Messages"
                figures={[
                    { label: 'New', value: formatNumber(stats.unread || 0) },
                    { label: 'In the inbox', value: formatNumber(stats.inbox || 0) },
                ]}
                panel={{
                    id: 'messages',
                    title: 'Boxes',
                    icon: 'fa-envelope',
                    items: [
                        { id: 'inbox', label: 'Inbox', icon: 'fa-inbox', count: stats.inbox || 0 },
                        { id: 'sent', label: 'Sent', icon: 'fa-paper-plane', count: stats.sent || 0 },
                        { id: 'notifications', label: 'Notifications', icon: 'fa-bell', count: stats.notifications || 0 },
                    ],
                    activeId: box,
                    onChange: (id) => list.set({ box: id === 'inbox' ? null : id }),
                }}
                search={box === 'notifications' ? undefined : { ...list.search, placeholder: 'Search messages' }}
                rows={messages.data}
                rowId={keyOf}
                columns={COLUMNS}
                record={(m) => ({
                    label: m.subject,
                    actions: [
                        { id: 'open', label: 'Read', icon: 'fa-envelope-open', variant: 'primary', onClick: () => open(m) },
                        { id: 'read', label: 'Mark as read', icon: 'fa-check', hidden: m.is_read || !canChange(m), onClick: () => markRead(m) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', hidden: !canChange(m), onClick: () => setDeleting({ url: paths(m).remove, title: `“${m.subject}”` }) },
                    ],
                })}
                pages={messages}
                onPage={list.page}
                empty={{ icon: 'fa-inbox', title: 'Nothing here', body: 'Messages from the contact form and other people show up here.' }}
            >
                <TfeModal
                    open={!!reading}
                    onClose={() => setReading(null)}
                    label={reading?.person || 'Message'}
                    title={reading?.subject || ''}
                    footer={(
                        <>
                            {reading?.email && (
                                <a className="tfe-btn tfe-btn--filled" href={`mailto:${reading.email}?subject=${encodeURIComponent(`Re: ${reading.subject}`)}`}>
                                    <i className="fas fa-reply" aria-hidden="true" /> Reply by email
                                </a>
                            )}
                            <button type="button" className="tfe-btn" onClick={() => setReading(null)}>Close</button>
                        </>
                    )}
                >
                    {reading && (
                        <>
                            <p className="tfe-form-help">{formatDateTime(reading.created_at)}</p>
                            <p style={{ whiteSpace: 'pre-line' }}>{reading.body}</p>
                        </>
                    )}
                </TfeModal>
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
