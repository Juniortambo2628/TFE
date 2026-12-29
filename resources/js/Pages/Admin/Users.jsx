import React, { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { AdminPagination, AdminRecordTable, AdminSummaryCards, useRowSelection } from '@okjt/dashboard';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import UserDialog from '@/Components/Admin/UserDialog';
import { formatDate, formatNumber } from '@/lib/utils';

/** The kinds of account (User::KINDS), as the side panel lists them. */
const ROLES = [
    { id: 'all', label: 'All users', icon: 'fa-users' },
    { id: 'fan', label: 'Fans', icon: 'fa-futbol', group: 'Role' },
    { id: 'partner', label: 'Partners', icon: 'fa-handshake', group: 'Role' },
    { id: 'institution', label: 'Schools & groups', icon: 'fa-school', group: 'Role' },
    { id: 'admin', label: 'Staff', icon: 'fa-user-shield', group: 'Role' },
];
const KIND_LABEL = { fan: 'Fan', partner: 'Partner', institution: 'School or group', admin: 'Staff' };

const SORTS = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'name', label: 'Name A–Z' },
    { value: 'email', label: 'Email A–Z' },
];
const EMAIL_STATES = [
    { value: 'all', label: 'Any email' },
    { value: 'verified', label: 'Email verified' },
    { value: 'unverified', label: 'Email not verified' },
];

const COLUMNS = [
    {
        id: 'name',
        label: 'Name',
        primary: true,
        render: (u) => (
            <>
                <span className="block truncate font-medium">{u.name}</span>
                <span className="block truncate text-xs text-tone-500">{u.email}</span>
            </>
        ),
    },
    { id: 'kind', label: 'Role', width: '9.5rem', phone: true, render: (u) => KIND_LABEL[u.kind] },
    {
        id: 'verified',
        label: 'Email',
        width: '9rem',
        render: (u) => (
            <span className={`tfe-pill ${u.email_verified_at ? 'tfe-pill--approved' : 'tfe-pill--pending'}`}>
                {u.email_verified_at ? 'Verified' : 'Not verified'}
            </span>
        ),
    },
    { id: 'joined', label: 'Joined', width: '8.5rem', render: (u) => formatDate(u.created_at) },
];

/**
 * Everyone with an account. The list is the server's: the search, the role,
 * the order and the page are all in the address, so a filtered list can be
 * shared and Back returns to it. Picking a row puts what can be done with
 * that person on the toolbar.
 */
export default function Users({ users, stats = {}, counts = {}, filters = {} }) {
    const { auth } = usePage().props;
    const role = filters.role || 'all';
    const [search, setSearch] = useState(filters.search || '');
    const [openUser, setOpenUser] = useState(null);
    const [confirming, setConfirming] = useState(null); // { action: 'admin' | 'delete', user }
    const [working, setWorking] = useState(false);

    const visit = (changes) => {
        const query = { search, role: filters.role, email: filters.email, sort: filters.sort, ...changes };
        router.get(route('admin.users'), Object.fromEntries(Object.entries(query).filter(([, v]) => v && v !== 'all' && v !== 'newest')), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    // Search as you type, once the typing pauses.
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    const onSearch = (value) => {
        setSearch(value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => visit({ search: value }), 300);
    };
    // A search arriving in the address (the header's search, Back) fills the box.
    useEffect(() => { setSearch(filters.search || ''); }, [filters.search]);

    const isMe = (user) => user.id === auth.user.id;
    const isOwner = auth.adminRole === 'owner';
    const pick = useRowSelection(users.data, (user) => ({
        label: user.name,
        actions: [
            { id: 'open', label: 'Open', icon: 'fa-pen', variant: 'primary', onClick: () => setOpenUser(user) },
            // Nobody changes their own access, and only an owner another admin's (UserController refuses both too).
            { id: 'admin', label: user.is_admin ? 'Remove admin' : 'Make admin', icon: 'fa-user-shield', hidden: isMe(user) || !isOwner, onClick: () => setConfirming({ action: 'admin', user }) },
            { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', hidden: isMe(user) || (user.is_admin && !isOwner), onClick: () => setConfirming({ action: 'delete', user }) },
        ],
    }));

    const confirm = () => {
        const { action, user } = confirming;
        const options = {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setWorking(true),
            onFinish: () => { setWorking(false); setConfirming(null); },
        };
        if (action === 'delete') router.delete(route('admin.users.destroy', user.id), options);
        else router.post(route('admin.users.toggle-admin', user.id), {}, options);
    };

    return (
        <AdminLayout title="Users">
            <DashboardPage
                hero={{
                    title: 'Users',
                    subtitle: 'Everyone with an account on TFE.',
                    breadcrumbs: [{ label: 'Users' }],
                }}
                summary={(
                    <AdminSummaryCards
                        cards={[
                            { label: 'Accounts', value: formatNumber(stats.total) },
                            { label: 'New today', value: formatNumber(stats.today) },
                            {
                                label: 'Email not verified',
                                value: formatNumber(stats.unverified),
                                active: filters.email === 'unverified',
                                onClick: () => visit({ email: filters.email === 'unverified' ? null : 'unverified' }),
                            },
                        ]}
                    />
                )}
                panel={{
                    id: 'users',
                    title: 'People',
                    icon: 'fa-users',
                    subtitle: `${formatNumber(users.total)} shown`,
                    items: ROLES.map((r) => ({ ...r, count: counts[r.id] ?? 0 })),
                    activeId: role,
                    onChange: (id) => visit({ role: id }),
                }}
                toolbar={{
                    search: { value: search, onChange: onSearch, placeholder: 'Search name or email' },
                    filters: [
                        { name: 'sort', title: 'Sort by', value: filters.sort || 'newest', onChange: (v) => visit({ sort: v }), options: SORTS },
                        { name: 'email', title: 'Email', value: filters.email || 'all', onChange: (v) => visit({ email: v }), options: EMAIL_STATES },
                    ],
                    selection: pick.selection,
                }}
                card={{
                    flush: true,
                    footer: users.last_page > 1 && (
                        <div className="tfe-kit-pages">
                            <AdminPagination
                                currentPage={users.current_page}
                                pageSize={users.per_page}
                                totalItems={users.total}
                                onPageChange={(page) => visit({ page })}
                            />
                        </div>
                    ),
                }}
            >
                <AdminRecordTable
                    {...pick.table}
                    label="Users"
                    rows={users.data}
                    columns={COLUMNS}
                    details={false}
                    empty={(
                        <div className="tfe-empty">
                            <div className="tfe-empty__icon"><i className="fas fa-users-slash" aria-hidden="true" /></div>
                            <div className="tfe-empty__title">No one matches</div>
                            <div className="tfe-empty__body">Try another name or email, or pick “All users”.</div>
                        </div>
                    )}
                />
            </DashboardPage>

            {openUser && <UserDialog key={openUser.id} user={openUser} isMe={isMe(openUser)} onClose={() => setOpenUser(null)} />}

            <ConfirmationDialog
                open={confirming?.action === 'admin'}
                onOpenChange={(open) => !open && setConfirming(null)}
                title={confirming?.user.is_admin ? `Remove admin from ${confirming.user.name}?` : `Make ${confirming?.user.name} an admin?`}
                description={confirming?.user.is_admin
                    ? 'They will no longer be able to open the admin.'
                    : 'They will be able to see and change everything here, including other people’s accounts. Narrow that under Share.'}
                confirmText={confirming?.user.is_admin ? 'Remove admin' : 'Make admin'}
                onConfirm={confirm}
                isLoading={working}
            />
            <ConfirmationDialog
                open={confirming?.action === 'delete'}
                onOpenChange={(open) => !open && setConfirming(null)}
                title={`Delete ${confirming?.user.name}?`}
                description="Their account and everything tied to it goes. This cannot be undone."
                confirmText="Delete"
                variant="destructive"
                onConfirm={confirm}
                isLoading={working}
            />
        </AdminLayout>
    );
}
