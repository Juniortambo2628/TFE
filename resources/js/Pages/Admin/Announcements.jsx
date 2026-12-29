import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell, Pill } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { formatDate, formatNumber } from '@/lib/utils';

const TYPES = [
    { value: 'info', label: 'Information' },
    { value: 'success', label: 'Good news' },
    { value: 'warning', label: 'Warning' },
    { value: 'danger', label: 'Urgent' },
];
const typeLabel = (a) => TYPES.find((t) => t.value === a.type)?.label || a.type;

const FIELDS = [
    { name: 'title', label: 'Title', required: true, placeholder: 'e.g. Planned maintenance', wide: true },
    { name: 'type', label: 'Kind', type: 'select', options: TYPES, initial: 'info', wide: true },
    { name: 'content', label: 'Message', type: 'textarea', required: true, wide: true },
    { name: 'is_active', label: 'Show it to fans', type: 'check', initial: true },
];

const COLUMNS = [
    { id: 'title', label: 'Announcement', primary: true, render: (a) => <NameCell name={a.title} sub={a.content} icon="fa-bullhorn" /> },
    { id: 'type', label: 'Kind', width: '8rem', render: typeLabel },
    { id: 'status', label: 'Status', width: '7rem', phone: true, render: (a) => <Pill tone={a.is_active ? 'approved' : 'concluded'}>{a.is_active ? 'Shown' : 'Hidden'}</Pill> },
    { id: 'posted', label: 'Posted', width: '8.5rem', render: (a) => formatDate(a.created_at) },
];

/** Messages to every fan. */
export default function Announcements({ announcements, counts = {}, filters }) {
    const list = useListQuery('admin.announcements', filters);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const toggle = (a) => router.put(route('admin.announcements.toggle', a.id), {}, { preserveScroll: true, preserveState: true });

    return (
        <AdminLayout title="Announcements">
            <CommentedRecords
                on="announcements"
                hero={{ title: 'Announcements', subtitle: 'Messages to every fan.', breadcrumbs: [{ label: 'Announcements' }] }}
                label="Announcements"
                figures={[
                    { label: 'Shown now', value: formatNumber(counts.shown || 0) },
                    { label: 'Hidden', value: formatNumber(counts.hidden || 0) },
                ]}
                panel={{
                    id: 'announcements',
                    title: 'Status',
                    icon: 'fa-bullhorn',
                    items: [
                        { id: 'all', label: 'All announcements', icon: 'fa-bullhorn', count: counts.all || 0 },
                        { id: 'shown', label: 'Shown', icon: 'fa-eye', group: 'Status', count: counts.shown || 0 },
                        { id: 'hidden', label: 'Hidden', icon: 'fa-eye-slash', group: 'Status', count: counts.hidden || 0 },
                    ],
                    activeId: filters?.status || 'all',
                    onChange: (id) => list.set({ status: id }),
                }}
                search={{ ...list.search, placeholder: 'Search announcements' }}
                actions={[{ id: 'new', label: 'Post', icon: 'fa-plus', variant: 'primary', onClick: () => setEditing({}) }]}
                rows={announcements.data}
                columns={COLUMNS}
                record={(a) => ({
                    label: a.title,
                    actions: [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(a) },
                        { id: 'toggle', label: a.is_active ? 'Hide' : 'Show', icon: a.is_active ? 'fa-eye-slash' : 'fa-eye', onClick: () => toggle(a) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting({ url: route('admin.announcements.destroy', a.id), title: `“${a.title}”` }) },
                    ],
                })}
                pages={announcements}
                onPage={list.page}
                empty={{ icon: 'fa-bullhorn', title: 'No announcements here', body: 'Post one from the toolbar, or clear the search.' }}
            >
                {editing && (
                    <RecordFormDialog
                        key={editing.id || 'new'}
                        label="Announcement"
                        record={editing.id ? editing : null}
                        fields={FIELDS}
                        routes={{ store: 'admin.announcements.store', update: 'admin.announcements.update' }}
                        onClose={() => setEditing(null)}
                    />
                )}
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
