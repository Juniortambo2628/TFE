import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import RecordsPage, { NameCell } from '@/Components/Common/RecordsPage';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { formatDateTime, formatNumber } from '@/lib/utils';

const WHO = {
    public: { label: 'Everyone', icon: 'fa-globe' },
    friends: { label: 'Friends', icon: 'fa-user-group' },
    tribe: { label: 'A tribe', icon: 'fa-users' },
};
const seenBy = (p) => WHO[p.visibility]?.label || 'Everyone';

/** What fans posted to the feed, to take down what should not be there. */
export default function Posts({ posts, counts = {}, filters }) {
    const list = useListQuery('admin.posts.index', filters);
    const [deleting, setDeleting] = useState(null);

    return (
        <AdminLayout title="Posts">
            <RecordsPage
                hero={{ title: 'Posts', subtitle: 'What fans share on the feed.', breadcrumbs: [{ label: 'Posts' }] }}
                label="Posts"
                figures={[{ label: 'Posts', value: formatNumber(counts.all || 0) }]}
                panel={{
                    id: 'posts',
                    title: 'Who can see it',
                    icon: 'fa-comment',
                    subtitle: `${formatNumber(posts.total)} shown`,
                    items: [
                        { id: 'all', label: 'All posts', icon: 'fa-comment', count: counts.all || 0 },
                        ...Object.entries(WHO).map(([id, w]) => ({ id, label: w.label, icon: w.icon, group: 'Shared with', count: counts[id] || 0 })),
                    ],
                    activeId: filters?.visibility || 'all',
                    onChange: (id) => list.set({ visibility: id }),
                }}
                search={{ ...list.search, placeholder: 'Search posts or people' }}
                rows={posts.data}
                columns={[
                    { id: 'content', label: 'Post', primary: true, render: (p) => <NameCell name={p.content || 'A picture'} sub={p.author} icon="fa-comment" /> },
                    { id: 'visibility', label: 'Seen by', width: '8rem', render: seenBy },
                    { id: 'posted', label: 'Posted', width: '12rem', phone: true, render: (p) => formatDateTime(p.created_at) },
                ]}
                record={(p) => ({
                    label: `${p.author}’s post`,
                    actions: [{
                        id: 'delete',
                        label: 'Delete',
                        icon: 'fa-trash',
                        variant: 'danger',
                        onClick: () => setDeleting({ url: route('admin.content.posts.delete', p.id), title: `${p.author}’s post`, text: 'Its comments and likes go with it. This cannot be undone.' }),
                    }],
                })}
                pages={posts}
                onPage={list.page}
                empty={{ icon: 'fa-comment', title: 'No posts here', body: 'Fans’ posts show up as they are shared.' }}
            >
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </RecordsPage>
        </AdminLayout>
    );
}
