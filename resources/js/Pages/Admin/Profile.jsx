import React from 'react';
import { useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import IdentityPreview from '@/Components/Common/IdentityPreview';

/**
 * An admin's own name, address and picture. Password, two-factor and passkeys
 * are on Security, the one page for them (Sprint 53).
 */
export default function Profile({ profile }) {
    const form = useForm({
        _method: 'put',
        name: profile.name || '',
        email: profile.email || '',
        avatar: profile.avatar || '',
        avatar_file: null,
    });
    const { data, setData } = form;
    const emailChanged = data.email.trim().toLowerCase() !== (profile.email || '').toLowerCase();

    const save = (e) => {
        e.preventDefault();
        form.post(route('admin.profile.update'), { forceFormData: true, preserveScroll: true });
    };

    return (
        <AdminLayout title="Profile">
            <DashboardPage
                hero={{ title: 'Profile', subtitle: 'Your name, address and picture.', breadcrumbs: [{ label: 'Profile' }] }}
                toolbar={{ actions: [{ id: 'security', label: 'Security', icon: 'fa-shield-alt', href: route('admin.security', undefined, false) }] }}
                panel={{
                    id: 'profile',
                    title: 'How you appear',
                    icon: 'fa-id-card',
                    content: (
                        <IdentityPreview
                            name={data.name}
                            sub={data.email}
                            avatar={data.avatar || undefined}
                            badge="System Admin"
                            rows={[
                                { icon: 'fas fa-envelope', value: profile.email_verified ? 'Address confirmed' : 'Address not confirmed yet' },
                                { icon: 'fas fa-calendar-alt', value: `Admin since ${profile.created_at}` },
                            ]}
                        />
                    ),
                }}
                card={{ title: 'Your details', footer: <SaveBar form="admin-profile" processing={form.processing} dirty={form.isDirty} /> }}
            >
                <form id="admin-profile" onSubmit={save}>
                    <FieldGrid
                        form={form}
                        prefix="admin"
                        fields={[
                            {
                                name: 'avatar_file',
                                label: 'Picture',
                                type: 'image',
                                variant: 'avatar',
                                gallery: true,
                                wide: true,
                                current: data.avatar,
                                onClear: () => setData((d) => ({ ...d, avatar: '', avatar_file: null })),
                                onPick: (url) => setData((d) => ({ ...d, avatar: url, avatar_file: null })),
                            },
                            { name: 'name', label: 'Full name', required: true, autoComplete: 'name' },
                            {
                                name: 'email',
                                label: 'Email address',
                                type: 'email',
                                required: true,
                                autoComplete: 'email',
                                help: emailChanged ? 'You will need to confirm the new address.' : undefined,
                            },
                        ]}
                    />
                </form>
            </DashboardPage>
        </AdminLayout>
    );
}
