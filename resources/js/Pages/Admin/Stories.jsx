import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { formatNumber } from '@/lib/utils';

const picture = (s) => (s.media_type === 'image' && s.media_url ? s.media_url : null);
const icon = (s) => (s.media_type === 'video' ? 'fa-video' : 'fa-image');

const COLUMNS = [
    { id: 'author', label: 'Story', primary: true, render: (s) => <NameCell name={s.user_name} sub={s.caption} image={picture(s)} icon={icon(s)} /> },
    { id: 'views', label: 'Views', width: '5.5rem', align: 'right', render: (s) => formatNumber(s.views_count ?? 0) },
    { id: 'replies', label: 'Replies', width: '5.5rem', align: 'right', render: (s) => formatNumber(s.replies_count ?? 0) },
    { id: 'expires', label: 'Ends', width: '12rem', render: (s) => s.expires_at },
    { id: 'status', label: 'Status', width: '6.5rem', phone: true, render: (s) => <Pill tone={s.is_expired ? 'concluded' : 'approved'}>{s.is_expired ? 'Ended' : 'Live'}</Pill> },
];

/** Fans' 24-hour photos and videos, to take down what should not be there. */
export default function Stories({ stories, counts = {}, filters }) {
    const list = useListQuery('admin.stories.index', filters);
    const [deleting, setDeleting] = useState(null);

    return (
        <AdminLayout title="Stories">
            <RecordsPage
                hero={{ title: 'Stories', subtitle: 'Fans’ photos and videos, each up for 24 hours.', breadcrumbs: [{ label: 'Stories' }] }}
                label="Stories"
                figures={[
                    { label: 'Live now', value: formatNumber(counts.live || 0) },
                    { label: 'Ended', value: formatNumber(counts.ended || 0) },
                ]}
                panel={{
                    id: 'stories',
                    title: 'Status',
                    icon: 'fa-images',
                    items: [
                        { id: 'all', label: 'All stories', icon: 'fa-images', count: counts.all || 0 },
                        { id: 'live', label: 'Live', icon: 'fa-circle-play', group: 'Status', count: counts.live || 0 },
                        { id: 'ended', label: 'Ended', icon: 'fa-clock', group: 'Status', count: counts.ended || 0 },
                    ],
                    activeId: filters?.status || 'all',
                    onChange: (id) => list.set({ status: id }),
                }}
                search={{ ...list.search, placeholder: 'Search people or captions' }}
                rows={stories.data}
                columns={COLUMNS}
                record={(s) => ({
                    label: `${s.user_name}’s story`,
                    actions: [{
                        id: 'delete',
                        label: 'Delete',
                        icon: 'fa-trash',
                        variant: 'danger',
                        onClick: () => setDeleting({ url: route('admin.stories.destroy', s.id), title: `${s.user_name}’s story` }),
                    }],
                })}
                card={(s) => ({
                    title: s.user_name,
                    eyebrow: s.media_type === 'video' ? 'Video' : 'Photo',
                    desc: s.caption,
                    accent: s.is_expired ? '#64748b' : '#8b5cf6',
                    cover: picture(s) || undefined,
                    artwork: picture(s) ? undefined : { icon: `fas ${icon(s)}` },
                    status: s.is_expired ? 'Ended' : 'Live',
                    meta: [
                        { label: 'Views', value: s.views_count ?? 0 },
                        { label: 'Replies', value: s.replies_count ?? 0 },
                    ],
                })}
                pages={stories}
                onPage={list.page}
                empty={{ icon: 'fa-images', title: 'No stories here', body: 'Fans’ stories show up as they are posted.' }}
            >
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </RecordsPage>
        </AdminLayout>
    );
}
