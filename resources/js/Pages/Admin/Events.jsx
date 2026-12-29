import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { formatNumber } from '@/lib/utils';

const TYPES = [
    { value: 'match_day', label: 'Match day', icon: 'fa-futbol' },
    { value: 'watch_party', label: 'Watch party', icon: 'fa-tv' },
    { value: 'tournament', label: 'Tournament', icon: 'fa-trophy' },
    { value: 'community', label: 'Community', icon: 'fa-users' },
];
const typeLabel = (e) => TYPES.find((t) => t.value === e.type)?.label || 'Other';

const FIELDS = [
    { name: 'title', label: 'Event', required: true, placeholder: 'e.g. Match day meet-up', wide: true },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'type', label: 'Type', type: 'select', options: [{ value: '', label: 'Pick a type' }, ...TYPES] },
    { name: 'location', label: 'Place', placeholder: 'e.g. Nairobi, Kenya', wide: true },
    { name: 'description', label: 'Description', type: 'textarea', rows: 4, wide: true },
    { name: 'image', label: 'Picture', type: 'image', current: (e) => e.image_url },
];

const COLUMNS = [
    { id: 'title', label: 'Event', primary: true, render: (e) => <NameCell name={e.title} sub={e.location} image={e.image_url} icon="fa-calendar" /> },
    { id: 'type', label: 'Type', width: '8.5rem', render: typeLabel },
    { id: 'date', label: 'Date', width: '8.5rem', phone: true, render: (e) => e.date_formatted },
    { id: 'rsvps', label: 'Going', width: '6rem', align: 'right', render: (e) => formatNumber(e.rsvps_count) },
];

/** Match days, watch parties and meet-ups fans can join. */
export default function Events({ events, stats = {}, counts = {}, filters }) {
    const list = useListQuery('admin.events', filters);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);

    return (
        <AdminLayout title="Events">
            <CommentedRecords
                on="events"
                hero={{ title: 'Events', subtitle: 'Match days, watch parties and meet-ups fans can join.', breadcrumbs: [{ label: 'Events' }] }}
                label="Events"
                figures={[
                    { label: 'Events', value: formatNumber(stats.total || 0) },
                    { label: 'Coming up', value: formatNumber(stats.upcoming || 0) },
                    { label: 'People going', value: formatNumber(stats.attendees || 0) },
                ]}
                panel={{
                    id: 'events',
                    title: 'Event types',
                    icon: 'fa-calendar',
                    subtitle: `${formatNumber(events.total)} shown`,
                    items: [
                        { id: 'all', label: 'All events', icon: 'fa-calendar', count: counts.all || 0 },
                        ...TYPES.map((t) => ({ id: t.value, label: t.label, icon: t.icon, group: 'Type', count: counts[t.value] || 0 })),
                    ],
                    activeId: filters?.type || 'all',
                    onChange: (id) => list.set({ type: id }),
                }}
                search={{ ...list.search, placeholder: 'Search events or places' }}
                actions={[{ id: 'new', label: 'New event', icon: 'fa-plus', variant: 'primary', onClick: () => setEditing({}) }]}
                rows={events.data}
                columns={COLUMNS}
                record={(e) => ({
                    label: e.title,
                    actions: [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(e) },
                        {
                            id: 'delete',
                            label: 'Delete',
                            icon: 'fa-trash',
                            variant: 'danger',
                            onClick: () => setDeleting({
                                url: route('admin.events.destroy', e.id),
                                title: `“${e.title}”`,
                                text: e.rsvps_count ? `${formatNumber(e.rsvps_count)} going will lose it. This cannot be undone.` : undefined,
                            }),
                        },
                    ],
                })}
                card={(e) => ({
                    title: e.title,
                    eyebrow: typeLabel(e),
                    desc: e.description,
                    accent: '#3b82f6',
                    cover: e.image_url || undefined,
                    artwork: e.image_url ? undefined : { icon: 'fas fa-calendar' },
                    meta: [
                        { label: 'Date', value: e.date_formatted || '—' },
                        { label: 'Place', value: e.location || '—' },
                    ],
                })}
                pages={events}
                onPage={list.page}
                empty={{ icon: 'fa-calendar-xmark', title: 'No events here', body: 'Add one from the toolbar, or pick “All events”.' }}
            >
                {editing && (
                    <RecordFormDialog
                        key={editing.id || 'new'}
                        label="Event"
                        record={editing.id ? editing : null}
                        fields={FIELDS}
                        routes={{ store: 'admin.events.store', update: 'admin.events.update' }}
                        onClose={() => setEditing(null)}
                    />
                )}
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
