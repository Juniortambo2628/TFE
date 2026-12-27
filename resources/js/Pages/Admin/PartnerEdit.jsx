import React from 'react';
import { useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import HubPreview from '@/Components/Common/HubPreview';

const FORM = 'partner-edit';

const toLines = (list) => (Array.isArray(list) ? list.join('\n') : '');
const fromLines = (text) => (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
const statsToText = (stats) => (Array.isArray(stats) ? stats.map((s) => `${s.label || ''}|${s.value || ''}`).join('\n') : '');
const textToStats = (text) => fromLines(text)
    .map((line) => {
        const [label, value] = line.split('|').map((part) => (part || '').trim());
        return { label, value };
    })
    .filter((s) => s.label && s.value);

/** "Finance Partner", never "Finance Partner Partner" (PartnerHub's own rule). */
const typeLabel = (type, types) => (type ? `${(types[type] || type).replace(/\s*Partner\s*$/i, '')} Partner` : 'Partner');

/** One partner: what TFE says about them, and their public page. */
export default function PartnerEdit({ partner, profile, partner_types: types = {} }) {
    const form = useForm({
        partner_type: partner.partner_type || '',
        verification_status: partner.verification_status || 'unverified',
        services_offered: toLines(partner.services_offered),
        display_name: profile.display_name || '',
        tagline: profile.tagline || '',
        about: profile.about || '',
        hero_image: profile.hero_image || '',
        logo_url: profile.logo_url || '',
        theme_accent: profile.theme_accent || '#dc143c',
        stats_text: statsToText(profile.stats),
        service_tags: toLines(profile.service_tags),
        contact_email: profile.contact_email || '',
        contact_phone: profile.contact_phone || '',
        website_url: profile.website_url || '',
        is_public: !!profile.is_public,
    });
    const { data } = form;
    const name = profile.display_name || partner.name;

    const save = (e) => {
        e.preventDefault();
        // The server takes lists; the form edits them one per line.
        form.transform(({ stats_text: stats, ...rest }) => ({
            ...rest,
            services_offered: fromLines(rest.services_offered),
            service_tags: fromLines(rest.service_tags),
            stats: textToStats(stats),
        }));
        form.put(route('admin.partners.update', partner.id), { preserveScroll: true, preserveState: true });
    };

    const section = (id, label, icon, description, fields) => ({
        id,
        label,
        icon,
        description,
        render: () => (
            <form id={FORM} onSubmit={save}>
                <FieldGrid form={form} fields={fields} prefix="partner" />
            </form>
        ),
        footer: <SaveBar form={FORM} processing={form.processing} dirty={form.isDirty} />,
    });

    return (
        <AdminLayout title={name}>
            <DashboardPage
                hero={{
                    title: name,
                    subtitle: partner.email,
                    breadcrumbs: [{ label: 'Partners', href: route('admin.partners.index', undefined, false) }, { label: name }],
                }}
                toolbar={{
                    actions: profile.public_url ? [{
                        id: 'page',
                        label: 'Open public page',
                        icon: 'fa-arrow-up-right-from-square',
                        onClick: () => window.open(profile.public_url, '_blank', 'noopener'),
                    }] : [],
                }}
                sectionsTitle="Partner"
                panel={{
                    content: (
                        <HubPreview
                            data={data}
                            partnerName={partner.name}
                            isVerified={data.verification_status === 'verified'}
                            partnerTypeLabel={typeLabel(data.partner_type, types)}
                        />
                    ),
                }}
                sections={[
                    section('account', 'Account', 'fa-user-shield', 'What TFE says about this partner.', [
                        { name: 'partner_type', label: 'Kind of partner', type: 'select', options: [{ value: '', label: 'Pick one' }, ...Object.entries(types).map(([value, label]) => ({ value, label }))] },
                        {
                            name: 'verification_status',
                            label: 'Verification',
                            type: 'select',
                            options: [
                                { value: 'unverified', label: 'Not verified' },
                                { value: 'pending', label: 'Waiting for review' },
                                { value: 'verified', label: 'Verified' },
                            ],
                        },
                        { name: 'services_offered', label: 'Services', type: 'textarea', rows: 4, wide: true, placeholder: 'Hotel bookings\nAirport transfers', help: 'One per line.' },
                        { name: 'is_public', label: 'Show the public page', type: 'check', wide: true, help: `At /partners/${profile.slug}` },
                    ]),
                    section('page', 'Public page', 'fa-store', 'What visitors read.', [
                        { name: 'display_name', label: 'Name', required: true },
                        { name: 'theme_accent', label: 'Colour', type: 'color' },
                        { name: 'tagline', label: 'Tagline', wide: true },
                        { name: 'about', label: 'About', type: 'textarea', rows: 5, wide: true },
                        { name: 'service_tags', label: 'Tags', type: 'textarea', rows: 4, help: 'One per line.' },
                        { name: 'stats_text', label: 'Figures', type: 'textarea', rows: 4, placeholder: 'Countries|15+\nFans reached|100K+', help: 'One per line, as Label|Value.' },
                    ]),
                    section('pictures', 'Pictures', 'fa-image', 'Paste an address from the media library.', [
                        { name: 'hero_image', label: 'Background', placeholder: '/storage/… or https://…', wide: true },
                        { name: 'logo_url', label: 'Logo', placeholder: '/storage/… or https://…', wide: true },
                    ]),
                    section('contact', 'Contact', 'fa-address-book', 'How fans reach them.', [
                        { name: 'contact_email', label: 'Email', type: 'email' },
                        { name: 'contact_phone', label: 'Phone', type: 'tel' },
                        { name: 'website_url', label: 'Website', type: 'url', placeholder: 'https://…', wide: true },
                    ]),
                ]}
            />
        </AdminLayout>
    );
}
