import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { formatDate, formatNumber } from '@/lib/utils';

const FIELDS = [
    { name: 'title', label: 'Title', required: true, wide: true },
    { name: 'category', label: 'Category', placeholder: 'e.g. Tickets', wide: true },
    { name: 'content', label: 'Article', type: 'textarea', rows: 8, required: true, wide: true },
    { name: 'image', label: 'Picture', type: 'image', current: (n) => (n.image ? n.image_url : null) },
];

const COLUMNS = [
    { id: 'title', label: 'Article', primary: true, render: (n) => <NameCell name={n.title} sub={n.content} image={n.image ? n.image_url : null} icon="fa-newspaper" /> },
    { id: 'category', label: 'Category', width: '9rem', render: (n) => n.category || 'General' },
    { id: 'posted', label: 'Posted', width: '8.5rem', phone: true, render: (n) => formatDate(n.created_at) || '—' },
];

/** The articles on the public News page. */
export default function News({ news, categories = [], filters }) {
    const list = useListQuery('admin.news.index', filters);
    const [editing, setEditing] = useState(null); // an article, or {} for a new one
    const [deleting, setDeleting] = useState(null);
    const total = categories.reduce((sum, c) => sum + c.count, 0);

    return (
        <AdminLayout title="News">
            <CommentedRecords
                on="news"
                hero={{ title: 'News', subtitle: 'The articles on the public News page.', breadcrumbs: [{ label: 'News' }] }}
                label="News articles"
                figures={[{ label: 'Articles', value: formatNumber(total) }]}
                panel={{
                    id: 'news',
                    title: 'Categories',
                    icon: 'fa-newspaper',
                    subtitle: `${formatNumber(news.total)} shown`,
                    items: [
                        { id: 'all', label: 'All articles', icon: 'fa-newspaper', count: total },
                        ...categories.map((c) => ({ id: c.name, label: c.name, icon: 'fa-tag', group: 'Category', count: c.count })),
                    ],
                    activeId: filters?.category || 'all',
                    onChange: (id) => list.set({ category: id }),
                }}
                search={{ ...list.search, placeholder: 'Search articles' }}
                actions={[{ id: 'new', label: 'Add article', icon: 'fa-plus', variant: 'primary', onClick: () => setEditing({}) }]}
                rows={news.data}
                columns={COLUMNS}
                record={(n) => ({
                    label: n.title,
                    actions: [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(n) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting({ url: route('admin.news.destroy', n.id), title: `“${n.title}”` }) },
                    ],
                })}
                card={(n) => ({
                    title: n.title,
                    eyebrow: n.category || 'General',
                    desc: n.content,
                    accent: '#06b6d4',
                    cover: n.image ? n.image_url : undefined,
                    artwork: n.image ? undefined : { icon: 'fas fa-newspaper' },
                    meta: [{ label: 'Posted', value: formatDate(n.created_at) || '—' }],
                })}
                pages={news}
                onPage={list.page}
                empty={{ icon: 'fa-newspaper', title: 'No articles here', body: 'Add one from the toolbar, or clear the search.' }}
            >
                {editing && (
                    <RecordFormDialog
                        key={editing.id || 'new'}
                        label="Article"
                        record={editing.id ? editing : null}
                        fields={FIELDS}
                        routes={{ store: 'admin.news.store', update: 'admin.news.update' }}
                        onClose={() => setEditing(null)}
                    />
                )}
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
