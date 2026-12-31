import React, { useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import RecordsPage, { NameCell } from '@/Components/Common/RecordsPage';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import useListQuery from '@/hooks/useListQuery';
import { MEDIA_ACCEPT } from '@okjt/ui/helpers';
import { formatNumber } from '@/lib/utils';

const size = (bytes) => {
    if (!bytes) return '0 KB';
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};
const dimensions = (a) => (a.width ? `${a.width} × ${a.height}` : '—');

const COLUMNS = [
    { id: 'name', label: 'File', primary: true, render: (a) => <NameCell name={a.name} image={a.kind === 'image' ? a.url : null} icon="fa-video" /> },
    { id: 'size', label: 'Size', width: '6.5rem', align: 'right', phone: true, render: (a) => size(a.size) },
    { id: 'dimensions', label: 'Dimensions', width: '9rem', render: dimensions },
    { id: 'added', label: 'Added', width: '8.5rem', render: (a) => a.created_at },
];

/**
 * The shared gallery of uploaded photos and videos. Uploads are compressed by
 * MediaLibraryService like every other, and any image field in the admin can
 * pick from here (MediaPicker).
 */
export default function Media({ assets, stats = {}, filters }) {
    const list = useListQuery('admin.media.index', filters);
    const fileInput = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [deleting, setDeleting] = useState(null);

    const upload = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        router.post(route('admin.media.store'), { files }, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => setUploading(true),
            onFinish: () => {
                setUploading(false);
                if (fileInput.current) fileInput.current.value = '';
            },
        });
    };

    return (
        <AdminLayout title="Media library">
            <input ref={fileInput} type="file" accept={MEDIA_ACCEPT.media} multiple hidden onChange={upload} aria-label="Files to upload" />
            <RecordsPage
                hero={{ title: 'Media library', subtitle: 'Upload once, then pick it in any image field.', breadcrumbs: [{ label: 'Media' }] }}
                label="Media files"
                view="cards"
                figures={[
                    { label: 'Files', value: formatNumber(stats.total || 0) },
                    { label: 'Storage used', value: size(stats.bytes) },
                ]}
                panel={{
                    id: 'media',
                    title: 'File types',
                    icon: 'fa-photo-film',
                    subtitle: `${formatNumber(assets.total)} shown`,
                    items: [
                        { id: 'all', label: 'All files', icon: 'fa-photo-film', count: stats.total || 0 },
                        { id: 'image', label: 'Pictures', icon: 'fa-image', group: 'Type', count: stats.images || 0 },
                        { id: 'video', label: 'Videos', icon: 'fa-video', group: 'Type', count: stats.videos || 0 },
                    ],
                    activeId: filters?.kind || 'all',
                    onChange: (id) => list.set({ kind: id }),
                }}
                search={{ ...list.search, placeholder: 'Search file names' }}
                actions={[{ id: 'upload', label: uploading ? 'Uploading…' : 'Upload', icon: 'fa-cloud-arrow-up', variant: 'primary', disabled: uploading, onClick: () => fileInput.current?.click() }]}
                rows={assets.data}
                columns={COLUMNS}
                record={(a) => ({
                    label: a.name,
                    actions: [
                        { id: 'open', label: 'Open file', icon: 'fa-arrow-up-right-from-square', onClick: () => window.open(a.url, '_blank', 'noopener') },
                        {
                            id: 'delete',
                            label: 'Delete',
                            icon: 'fa-trash',
                            variant: 'danger',
                            onClick: () => setDeleting({ url: route('admin.media.destroy', a.id), title: a.name, text: 'Pages that use it go back to their placeholder.' }),
                        },
                    ],
                })}
                card={(a) => ({
                    title: a.name,
                    eyebrow: a.kind === 'video' ? 'Video' : 'Picture',
                    accent: a.kind === 'video' ? '#06b6d4' : '#8b5cf6',
                    cover: a.kind === 'image' ? a.url : undefined,
                    artwork: a.kind === 'image' ? undefined : { icon: 'fas fa-video' },
                    meta: [
                        { label: 'Size', value: size(a.size) },
                        { label: 'Dimensions', value: dimensions(a) },
                    ],
                })}
                pages={assets}
                onPage={list.page}
                empty={{ icon: 'fa-photo-film', title: 'No files here', body: 'Upload photos or videos from the toolbar.' }}
            >
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </RecordsPage>
        </AdminLayout>
    );
}
