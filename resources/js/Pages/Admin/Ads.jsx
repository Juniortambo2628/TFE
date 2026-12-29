import React, { useMemo, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import RecordFormDialog from '@/Components/Admin/RecordFormDialog';
import DeleteRecord from '@/Components/Admin/DeleteRecord';
import { formatNumber } from '@/lib/utils';

const TYPES = [
    { value: 'banner', label: 'Banner', icon: 'fa-rectangle-ad' },
    { value: 'popup', label: 'Popup', icon: 'fa-window-restore' },
    { value: 'sidebar', label: 'Sidebar', icon: 'fa-table-columns' },
];
const typeLabel = (ad) => TYPES.find((t) => t.value === ad.ad_type)?.label || 'Banner';

const FIELDS = [
    { name: 'title', label: 'Title', required: true, wide: true },
    { name: 'partner_name', label: 'Partner' },
    { name: 'ad_type', label: 'Type', type: 'select', options: TYPES, initial: 'banner' },
    { name: 'link_url', label: 'Link', type: 'url', placeholder: 'https://…', wide: true },
    { name: 'description', label: 'Text', type: 'textarea', rows: 3, wide: true },
    { name: 'image', label: 'Picture', type: 'image', current: (ad) => (ad.image_url ? ad.image_display_url : null) },
];

const COLUMNS = [
    { id: 'title', label: 'Ad', primary: true, render: (ad) => <NameCell name={ad.title} sub={ad.partner_name} image={ad.image_url ? ad.image_display_url : null} icon="fa-rectangle-ad" /> },
    { id: 'type', label: 'Type', width: '7rem', render: typeLabel },
    { id: 'impressions', label: 'Seen', width: '6rem', align: 'right', render: (ad) => formatNumber(ad.impressions || 0) },
    { id: 'clicks', label: 'Clicks', width: '6rem', align: 'right', phone: true, render: (ad) => formatNumber(ad.clicks || 0) },
];

/** The ads partners run in the fan feed. */
export default function Ads({ ads = [] }) {
    const [type, setType] = useState('all');
    const [text, setText] = useState('');
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const sum = (key) => ads.reduce((all, ad) => all + (ad[key] || 0), 0);
    const shown = useMemo(() => {
        const find = text.trim().toLowerCase();
        return ads.filter((ad) => (type === 'all' || ad.ad_type === type)
            && `${ad.title} ${ad.partner_name || ''}`.toLowerCase().includes(find));
    }, [ads, type, text]);

    return (
        <AdminLayout title="Ads">
            <CommentedRecords
                on="ads"
                hero={{ title: 'Ads', subtitle: 'What partners advertise to fans.', breadcrumbs: [{ label: 'Ads' }] }}
                label="Ads"
                figures={[
                    { label: 'Ads', value: formatNumber(ads.length) },
                    { label: 'Times seen', value: formatNumber(sum('impressions')) },
                    { label: 'Clicks', value: formatNumber(sum('clicks')) },
                ]}
                panel={{
                    id: 'ads',
                    title: 'Ad types',
                    icon: 'fa-rectangle-ad',
                    items: [
                        { id: 'all', label: 'All ads', icon: 'fa-layer-group', count: ads.length },
                        ...TYPES.map((t) => ({ id: t.value, label: t.label, icon: t.icon, group: 'Type', count: ads.filter((ad) => ad.ad_type === t.value).length })),
                    ],
                    activeId: type,
                    onChange: setType,
                }}
                search={{ value: text, onChange: setText, placeholder: 'Search ads' }}
                actions={[{ id: 'new', label: 'New ad', icon: 'fa-plus', variant: 'primary', onClick: () => setEditing({}) }]}
                rows={shown}
                columns={COLUMNS}
                record={(ad) => ({
                    label: ad.title,
                    actions: [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(ad) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting({ url: route('admin.ads.destroy', ad.id), title: `“${ad.title}”` }) },
                    ],
                })}
                card={(ad) => ({
                    title: ad.title,
                    eyebrow: typeLabel(ad),
                    desc: ad.description,
                    cover: ad.image_url ? ad.image_display_url : undefined,
                    artwork: ad.image_url ? undefined : { icon: 'fas fa-ad' },
                    pills: ad.partner_name ? [ad.partner_name] : [],
                    meta: [
                        { label: 'Seen', value: formatNumber(ad.impressions || 0) },
                        { label: 'Clicks', value: formatNumber(ad.clicks || 0) },
                    ],
                })}
                empty={{ icon: 'fa-rectangle-ad', title: 'No ads here', body: 'Add one from the toolbar, or pick “All ads”.' }}
            >
                {editing && (
                    <RecordFormDialog
                        key={editing.id || 'new'}
                        label="Ad"
                        record={editing.id ? editing : null}
                        fields={FIELDS}
                        routes={{ store: 'admin.ads.store', update: 'admin.ads.update' }}
                        onClose={() => setEditing(null)}
                    />
                )}
                <DeleteRecord target={deleting} onClose={() => setDeleting(null)} />
            </CommentedRecords>
        </AdminLayout>
    );
}
