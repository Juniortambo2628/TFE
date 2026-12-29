import React, { useMemo, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell, Pill } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import { formatNumber } from '@/lib/utils';

const STATUS = {
    verified: { label: 'Verified', tone: 'approved', icon: 'fa-circle-check' },
    pending: { label: 'Waiting', tone: 'pending', icon: 'fa-clock' },
    unverified: { label: 'Not verified', tone: 'info', icon: 'fa-circle-question' },
};
const statusOf = (p) => STATUS[p.verification_status] || STATUS.unverified;
const nameOf = (p) => p.profile_display_name || p.name;

/** Every partner account: verify, feature and edit its public page. */
export default function Partners({ partners = [], partner_types: types = {} }) {
    const [status, setStatus] = useState('all');
    const [type, setType] = useState('all');
    const [text, setText] = useState('');
    const typeLabel = (p) => types[p.partner_type] || p.partner_type || 'Partner';
    const shown = useMemo(() => {
        const find = text.trim().toLowerCase();
        return partners.filter((p) => (status === 'all' || (p.verification_status || 'unverified') === status)
            && (type === 'all' || p.partner_type === type)
            && `${nameOf(p)} ${p.name} ${p.email}`.toLowerCase().includes(find));
    }, [partners, status, type, text]);
    const count = (key) => partners.filter((p) => (p.verification_status || 'unverified') === key).length;

    return (
        <AdminLayout title="Partners">
            <CommentedRecords
                on="partners"
                hero={{ title: 'Partners', subtitle: 'Verify them, feature them and edit their public pages.', breadcrumbs: [{ label: 'Partners' }] }}
                label="Partners"
                figures={[
                    { label: 'Partners', value: formatNumber(partners.length) },
                    { label: 'Public pages', value: formatNumber(partners.filter((p) => p.profile_is_public).length) },
                    { label: 'Listings', value: formatNumber(partners.reduce((sum, p) => sum + p.listings_count, 0)) },
                ]}
                panel={{
                    id: 'partners',
                    title: 'Verification',
                    icon: 'fa-handshake',
                    subtitle: `${formatNumber(shown.length)} shown`,
                    items: [
                        { id: 'all', label: 'All partners', icon: 'fa-handshake', count: partners.length },
                        ...Object.entries(STATUS).map(([id, s]) => ({ id, label: s.label, icon: s.icon, group: 'Status', count: count(id) })),
                    ],
                    activeId: status,
                    onChange: setStatus,
                }}
                search={{ value: text, onChange: setText, placeholder: 'Search partners' }}
                filters={[{
                    name: 'type',
                    title: 'Kind of partner',
                    value: type,
                    onChange: setType,
                    options: [{ value: 'all', label: 'Any kind' }, ...Object.entries(types).map(([value, label]) => ({ value, label }))],
                }]}
                rows={shown}
                columns={[
                    { id: 'name', label: 'Partner', primary: true, render: (p) => <NameCell name={nameOf(p)} sub={p.email} image={p.logo_url} icon="fa-handshake" /> },
                    { id: 'type', label: 'Kind', width: '12.5rem', render: typeLabel },
                    { id: 'status', label: 'Status', width: '8.5rem', phone: true, render: (p) => <Pill tone={statusOf(p).tone}>{statusOf(p).label}</Pill> },
                    { id: 'listings', label: 'Listings', width: '6rem', align: 'right', render: (p) => formatNumber(p.listings_count) },
                    { id: 'joined', label: 'Joined', width: '8.5rem', render: (p) => p.created_at },
                ]}
                record={(p) => ({
                    label: nameOf(p),
                    actions: [
                        { id: 'edit', label: 'Open', icon: 'fa-pen', variant: 'primary', href: route('admin.partners.edit', p.id, false) },
                        { id: 'page', label: 'Public page', icon: 'fa-globe', hidden: !p.profile_is_public, href: `/partners/${p.profile_slug}` },
                    ],
                })}
                card={(p) => ({
                    accent: p.theme_accent || '#3b82f6',
                    artwork: p.logo_url ? { src: p.logo_url, variant: 'thumb' } : { icon: 'fas fa-handshake' },
                    eyebrow: typeLabel(p),
                    title: nameOf(p),
                    desc: p.tagline || p.email,
                    status: statusOf(p).label,
                    pills: [p.profile_is_public ? 'Public page' : 'Private', `${p.listings_count} listing${p.listings_count === 1 ? '' : 's'}`],
                })}
                empty={{ icon: 'fa-handshake', title: 'No partners here', body: 'Partners show up when they sign up. Clear the search or filters to see more.' }}
            />
        </AdminLayout>
    );
}
