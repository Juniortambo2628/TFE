import React, { useState } from 'react';
import { AdminRecordTable } from '@okjt/dashboard';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import { privacyLabel, tribeFields } from '@/Components/Admin/tribeForm';
import { formatDate, formatNumber } from '@/lib/utils';

const MEMBER_COLUMNS = [
    { id: 'name', label: 'Member', primary: true, render: (m) => m.user?.name || 'Deleted account' },
    { id: 'role', label: 'Role', width: '8rem', phone: true, render: (m) => (m.role === 'admin' ? 'Tribe admin' : 'Member') },
    { id: 'joined', label: 'Joined', width: '9rem', render: (m) => formatDate(m.joined_at) || '—' },
];

export default function TribeDetail({ tribe, tournaments = [] }) {
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(null);
    const members = tribe.members || [];
    const tournament = tournaments.find((t) => t.id === tribe.tournament_id);

    return (
        <AdminLayout title={tribe.name}>
            <DashboardPage
                hero={{
                    title: tribe.name,
                    subtitle: `Started by ${tribe.creator?.name || 'a deleted account'}`,
                    breadcrumbs: [{ label: 'Tribes', href: route('admin.tribes.index', undefined, false) }, { label: tribe.name }],
                }}
                summary={<Figures items={[
                    { label: 'Members', value: formatNumber(tribe.member_count || members.length) },
                    { label: 'Posts', value: formatNumber(tribe.posts_count || 0) },
                ]} />}
                sectionsTitle="Tribe"
                sections={[
                    {
                        id: 'about',
                        label: 'About',
                        icon: 'fa-circle-info',
                        render: () => (
                            <FactList facts={[
                                ['Description', tribe.description || 'None yet'],
                                ['Who can join', privacyLabel(tribe.privacy)],
                                ['Tournament', tournament?.name || 'Every tournament'],
                                ['Posting', tribe.forum_enabled ? 'Members can post' : 'Turned off'],
                                ['Started', formatDate(tribe.created_at)],
                                ['Address', tribe.slug],
                            ]} />
                        ),
                    },
                    {
                        id: 'members',
                        label: 'Members',
                        icon: 'fa-users',
                        count: members.length,
                        flush: true,
                        render: () => (
                            <AdminRecordTable
                                label="Members"
                                rows={members}
                                columns={MEMBER_COLUMNS}
                                details={false}
                                empty={<EmptyRecords icon="fa-users" title="No members yet" />}
                            />
                        ),
                    },
                ]}
                toolbar={{
                    actions: [
                        { id: 'edit', label: 'Edit tribe', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(true) },
                        { id: 'view', label: 'See it as a fan', icon: 'fa-eye', href: route('fan.tribes.show', tribe.id, false) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting({ url: route('admin.tribes.destroy', tribe.id), title: tribe.name, text: 'Its posts and memberships go with it. This cannot be undone.' }) },
                    ],
                }}
            />
            {editing && (
                <RecordFormDialog
                    label="Tribe"
                    record={{ ...tribe, title: tribe.name }}
                    fields={tribeFields(tournaments)}
                    routes={{ update: 'admin.tribes.update' }}
                    onClose={() => setEditing(false)}
                />
            )}
            <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
        </AdminLayout>
    );
}
