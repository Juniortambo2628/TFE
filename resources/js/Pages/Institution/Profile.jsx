import React from 'react';
import { useForm } from '@inertiajs/react';
import InstitutionLayout from '@/Layouts/InstitutionLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import IdentityPreview from '@/Components/Common/IdentityPreview';
import { statusLabel } from '@/lib/utils';

const FORM = 'institution-form';

/**
 * The institution's own record (Sprint 62): what it is, and who may act for
 * it. The official's name lives on the account and the rest on the
 * institution's profile; the server saves both from this one form.
 * Verification is shown, never edited here.
 */
export default function InstitutionProfile({ profile, institutionTypes = {} }) {
    const form = useForm({
        institution_name: profile.institution_name || '',
        institution_type: profile.institution_type || 'school',
        registration_number: profile.registration_number || '',
        country: profile.country || '',
        city: profile.city || '',
        address: profile.address || '',
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        official_role: profile.official_role || '',
        contact_phone: profile.contact_phone || '',
    });
    const { data } = form;
    const official = `${data.first_name} ${data.last_name}`.trim();

    const save = (e) => {
        e.preventDefault();
        form.put(route('institution.profile.update'), { preserveScroll: true, preserveState: true });
    };
    const section = (id, label, icon, description, fields) => ({
        id,
        label,
        icon,
        description,
        render: () => (
            <form id={FORM} onSubmit={save}>
                <FieldGrid form={form} fields={fields} prefix="ip" />
            </form>
        ),
        footer: <SaveBar form={FORM} processing={form.processing} dirty={form.isDirty} label="Save details" />,
    });

    return (
        <InstitutionLayout title="Institution">
            <DashboardPage
                hero={{
                    title: 'Institution details',
                    subtitle: 'Who you are, and who may act for you.',
                    breadcrumbs: [{ label: 'Institution' }],
                }}
                sectionsTitle="Details"
                panel={{
                    content: (
                        <IdentityPreview
                            name={data.institution_name || 'Your institution'}
                            sub={institutionTypes[data.institution_type] || 'Institution'}
                            accent="#0d9488"
                            badge={`Verification: ${statusLabel(profile.verification_status || 'pending').toLowerCase()}`}
                            rows={[
                                { icon: 'fas fa-user-tie', value: [official, data.official_role].filter(Boolean).join(' · ') },
                                { icon: 'fas fa-envelope', value: profile.email },
                                { icon: 'fas fa-phone', value: data.contact_phone },
                                { icon: 'fas fa-location-dot', value: [data.city, data.country].filter(Boolean).join(', ') },
                                { icon: 'fas fa-hashtag', value: data.registration_number },
                            ]}
                        />
                    ),
                }}
                sections={[
                    section('institution', 'The institution', 'fa-school', 'Used on every group request you make.', [
                        { name: 'institution_name', label: 'Institution name', wide: true },
                        { name: 'institution_type', label: 'Type', type: 'select', options: Object.entries(institutionTypes).map(([value, label]) => ({ value, label })) },
                        { name: 'registration_number', label: 'Registration number (optional)' },
                        { name: 'country', label: 'Country' },
                        { name: 'city', label: 'City or town (optional)' },
                        { name: 'address', label: 'Address (optional)', type: 'textarea', rows: 2, maxLength: 500, wide: true },
                    ]),
                    section('official', 'Appointed official', 'fa-user-tie', 'Who a travel partner contacts about your trips.', [
                        { name: 'first_name', label: 'First name' },
                        { name: 'last_name', label: 'Last name' },
                        { name: 'official_role', label: 'Their role' },
                        { name: 'contact_phone', label: 'Phone (optional)', type: 'tel' },
                    ]),
                ]}
            />
        </InstitutionLayout>
    );
}
