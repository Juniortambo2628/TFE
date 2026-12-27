import React from 'react';
import { useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import IdentityPreview from '@/Components/Common/IdentityPreview';
import { assetPath } from '@/lib/assets';

const FORM = 'site-settings';

const SOCIAL = [
    { name: 'social_facebook', label: 'Facebook', type: 'url', placeholder: 'https://facebook.com/yourpage' },
    { name: 'social_twitter', label: 'X (Twitter)', type: 'url', placeholder: 'https://x.com/yourhandle' },
    { name: 'social_instagram', label: 'Instagram', type: 'url', placeholder: 'https://instagram.com/yourhandle' },
    { name: 'social_youtube', label: 'YouTube', type: 'url', placeholder: 'https://youtube.com/yourchannel' },
];

/**
 * The site's name, logo, links and maintenance switch (kept, not used yet). What belongs to one
 * tournament is under Admin → Tournaments.
 */
export default function Settings({ settings = {} }) {
    const { tournament_list: tournaments = [] } = usePage().props;
    const form = useForm({
        site_name: settings.site_name || 'The Football Experience',
        site_tagline: settings.site_tagline || '',
        logo: null,
        favicon: null,
        social_facebook: settings.social_facebook || '',
        social_twitter: settings.social_twitter || '',
        social_instagram: settings.social_instagram || '',
        social_youtube: settings.social_youtube || '',
        meta_title: settings.meta_title || '',
        meta_description: settings.meta_description || '',
        google_analytics: settings.google_analytics || '',
        maintenance_mode: [true, 1, '1', 'true'].includes(settings.maintenance_mode),
        active_tournament: settings.active_tournament
            || tournaments.find((t) => t.status !== 'concluded')?.id
            || tournaments[0]?.id
            || '',
    });
    const { data } = form;

    const save = (e) => {
        e.preventDefault();
        // A picture nobody touched is left out: sent as nothing, it replaced
        // the logo and favicon with nothing on every save (Dec 2026).
        // '' is a picture that was taken away.
        form.transform(({ logo, favicon, ...rest }) => ({
            ...rest,
            ...(logo !== null && { logo }),
            ...(favicon !== null && { favicon }),
        }));
        form.post(route('admin.settings.update'), { preserveScroll: true, preserveState: true, forceFormData: true });
    };

    const section = (id, label, icon, description, fields, more) => ({
        id,
        label,
        icon,
        description,
        render: () => (
            <form id={FORM} onSubmit={save}>
                <FieldGrid form={form} fields={fields} prefix="site" />
                {more}
            </form>
        ),
        footer: <SaveBar form={FORM} processing={form.processing} dirty={form.isDirty} />,
    });

    return (
        <AdminLayout title="Settings">
            <DashboardPage
                hero={{ title: 'Site settings', subtitle: 'The site’s name, links and search listing.', breadcrumbs: [{ label: 'Settings' }] }}
                sectionsTitle="Settings"
                panel={{
                    // Nothing outside this page reads these settings yet (checked
                    // Dec 2026). Take this line out when the site does.
                    footer: <p className="tfe-form-help">These are saved here, but the public site does not use them yet.</p>,
                    content: (
                        <IdentityPreview
                            name={data.site_name || 'The Football Experience'}
                            sub={data.site_tagline}
                            avatar={settings.logo && data.logo !== '' ? assetPath(settings.logo) : null}
                            badge={data.maintenance_mode ? 'Maintenance' : 'Live'}
                        />
                    ),
                }}
                sections={[
                    section('site', 'Name and logo', 'fa-globe', 'What TFE calls itself.', [
                        { name: 'site_name', label: 'Site name' },
                        { name: 'site_tagline', label: 'Tagline', placeholder: 'A short description' },
                        { name: 'logo', label: 'Logo', type: 'image', current: settings.logo || null, hint: 'PNG or WebP, about 256px tall', onClear: () => form.setData('logo', '') },
                        { name: 'favicon', label: 'Browser tab icon', type: 'image', current: settings.favicon || null, hint: 'Square PNG, 512×512', onClear: () => form.setData('favicon', '') },
                    ]),
                    section('social', 'Social links', 'fa-share-nodes', 'TFE’s own accounts.', SOCIAL),
                    section('seo', 'Search listing', 'fa-magnifying-glass', 'For Google and link previews.', [
                        { name: 'meta_title', label: 'Page title', wide: true },
                        { name: 'meta_description', label: 'Description', type: 'textarea', rows: 3, wide: true },
                        { name: 'google_analytics', label: 'Google Analytics ID', placeholder: 'G-XXXXXXXXXX' },
                    ]),
                    section('maintenance', 'Maintenance', 'fa-screwdriver-wrench', 'For closing the site while it is worked on.', [
                        {
                            name: 'maintenance_mode',
                            label: 'Show visitors a maintenance page',
                            type: 'check',
                            wide: true,
                        },
                    ]),
                ]}
            />
        </AdminLayout>
    );
}
