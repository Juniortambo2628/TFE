import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import { PRIVACY, privacyLabel, tribeFields } from '@/Components/Admin/tribeForm';
import useListQuery from '@/hooks/useListQuery';
import { formatNumber } from '@/lib/utils';

const scope = (t) => t.tournament_short || 'Every tournament';

const COLUMNS = [
    { id: 'name', label: 'Tribe', primary: true, render: (t) => <NameCell name={t.name} sub={`Started by ${t.creator_name}`} icon="fa-users" /> },
    { id: 'tournament', label: 'Tournament', width: '10rem', render: scope },
    { id: 'privacy', label: 'Joining', width: '7.5rem', render: (t) => privacyLabel(t.privacy) },
    { id: 'members', label: 'Members', width: '7rem', align: 'right', phone: true, render: (t) => formatNumber(t.member_count) },
    { id: 'created', label: 'Started', width: '8.5rem', render: (t) => t.created_at },
];

/** The communities fans run, each for one tournament or all of them. */
export default function Tribes({ tribes, tournaments = [], counts = {}, members = 0, filters }) {
    const list = useListQuery('admin.tribes.index', filters);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);

    return (
        <AdminLayout title="Tribes">
            <CommentedRecords
                on="tribes"
                hero={{ title: 'Tribes', subtitle: 'The communities fans run.', breadcrumbs: [{ label: 'Tribes' }] }}
                label="Tribes"
                figures={[
                    { label: 'Tribes', value: formatNumber(counts.all || 0) },
                    { label: 'Memberships', value: formatNumber(members) },
                ]}
                panel={{
                    id: 'tribes',
                    title: 'Who can join',
                    icon: 'fa-users',
                    subtitle: `${formatNumber(tribes.total)} shown`,
                    items: [
                        { id: 'all', label: 'All tribes', icon: 'fa-users', count: counts.all || 0 },
                        ...PRIVACY.map((p) => ({ id: p.value, label: p.label, icon: p.icon, group: 'Joining', count: counts[p.value] || 0 })),
                    ],
                    activeId: filters?.privacy || 'all',
                    onChange: (id) => list.set({ privacy: id }),
                }}
                search={{ ...list.search, placeholder: 'Search tribes' }}
                filters={[{
                    name: 'tournament',
                    title: 'Tournament',
                    value: filters?.tournament || 'all',
                    onChange: (v) => list.set({ tournament: v }),
                    options: [{ value: 'all', label: 'Any tournament' }, ...tournaments.map((t) => ({ value: t.id, label: t.name }))],
                }]}
                rows={tribes.data}
                columns={COLUMNS}
                record={(t) => ({
                    label: t.name,
                    actions: [
                        { id: 'open', label: 'Open', icon: 'fa-arrow-right', variant: 'primary', href: route('admin.tribes.show', t.id, false) },
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', onClick: () => setEditing(t) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting({ url: route('admin.tribes.destroy', t.id), title: t.name, text: 'Its posts and memberships go with it. This cannot be undone.' }) },
                    ],
                })}
                pages={tribes}
                onPage={list.page}
                empty={{ icon: 'fa-users', title: 'No tribes here', body: 'Fans start tribes from their dashboard. Clear the search or filters to see more.' }}
            >
                {editing && (
                    <RecordFormDialog
                        key={editing.id}
                        label="Tribe"
                        record={{ ...editing, title: editing.name }}
                        fields={tribeFields(tournaments)}
                        routes={{ update: 'admin.tribes.update' }}
                        onClose={() => setEditing(null)}
                    />
                )}
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
