import React from 'react';
import { useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import HubPreview from '@/Components/Common/HubPreview';

const FORM = 'partner-profile';
const toTags = (text) => text.split(',').map((t) => t.trim()).filter(Boolean);

/** A partner's account and their public page, which shows beside the form as they type. */
export default function Profile({ profile }) {
    const b = profile.branding || {};
    const form = useForm({
        name: profile.name || '',
        company_name: profile.company_name || '',
        email: profile.email,
        avatar: profile.avatar || '',
        avatar_file: null,
        display_name: b.display_name || '',
        tagline: b.tagline || '',
        about: b.about || '',
        theme_accent: b.theme_accent || '#dc2626',
        website_url: b.website_url || '',
        contact_email: b.contact_email || '',
        contact_phone: b.contact_phone || '',
        service_tags_text: (b.service_tags || []).join(', '),
        is_public: !!b.is_public,
        logo_url: b.logo_url || '',
        logo_file: null,
        hero_image: b.hero_image || '',
        hero_image_file: null,
    });
    const { data, setData } = form;

    const save = (e) => {
        e.preventDefault();
        form.transform(({ service_tags_text: tags, email, ...d }) => ({ ...d, service_tags: toTags(tags) }));
        form.post(route('partner.profile.update'), { forceFormData: true, preserveScroll: true, preserveState: true });
    };

    /** A picture field: the file goes up as `file`, the address it has now is in `url`. */
    const picture = (file, url, label, more) => ({
        name: file,
        label,
        type: 'image',
        current: data[url],
        onClear: () => setData((d) => ({ ...d, [url]: '', [file]: null })),
        ...more,
    });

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
        <PartnerLayout title="Profile">
            <DashboardPage
                hero={{
                    title: 'Profile',
                    subtitle: `${profile.partner_type_label || 'Partner'} since ${profile.created_at}`,
                    breadcrumbs: [{ label: 'Profile' }],
                }}
                toolbar={{ actions: b.hub_url ? [{ id: 'page', label: 'Open public page', icon: 'fa-arrow-up-right-from-square', onClick: () => window.open(b.hub_url, '_blank', 'noopener') }] : [] }}
                sectionsTitle="Profile"
                panel={{
                    content: (
                        <HubPreview
                            data={{ ...data, slug: b.slug, service_tags: toTags(data.service_tags_text) }}
                            partnerName={profile.name}
                            partnerTypeLabel={profile.partner_type_label}
                        />
                    ),
                }}
                sections={[
                    section('account', 'Account', 'fa-user-circle', 'Who you are on TFE.', [
                        picture('avatar_file', 'avatar', 'Picture', { variant: 'avatar', wide: true }),
                        { name: 'name', label: 'Full name', required: true, autoComplete: 'name' },
                        { name: 'company_name', label: 'Company name', autoComplete: 'organization' },
                        { name: 'email', label: 'Email address', type: 'email', disabled: true, wide: true, help: 'You sign in with it, so it cannot be changed here. Fans see your contact details instead.' },
                    ]),
                    section('page', 'Public page', 'fa-store', 'What fans read about you.', [
                        { name: 'display_name', label: 'Name fans see' },
                        { name: 'theme_accent', label: 'Colour', type: 'color' },
                        { name: 'tagline', label: 'Tagline', wide: true, placeholder: 'One line that says what you do' },
                        { name: 'about', label: 'About', type: 'textarea', rows: 5, wide: true },
                        { name: 'service_tags_text', label: 'What you offer', wide: true, placeholder: 'Matchday flights, Group fares, Flexible dates', help: 'Separate them with commas.' },
                        { name: 'is_public', label: 'Show my page to everyone', type: 'check', wide: true, help: `Lists you at /partners${b.slug ? ` and shows /partners/${b.slug}` : ''}.` },
                    ]),
                    section('pictures', 'Pictures', 'fa-image', 'The background and logo of your page.', [
                        picture('hero_image_file', 'hero_image', 'Background'),
                        picture('logo_file', 'logo_url', 'Logo'),
                    ]),
                    section('contact', 'Contact', 'fa-address-card', 'How fans reach you.', [
                        { name: 'website_url', label: 'Website', type: 'url', placeholder: 'https://…', wide: true },
                        { name: 'contact_email', label: 'Email', type: 'email' },
                        { name: 'contact_phone', label: 'Phone', type: 'tel', placeholder: '+254 700 000 000' },
                    ]),
                ]}
            />
        </PartnerLayout>
    );
}
