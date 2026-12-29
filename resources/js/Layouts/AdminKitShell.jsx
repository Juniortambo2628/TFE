import React from 'react';
import KitShell from './KitShell';
import AdminTeam, { ADMIN_TEAM } from './AdminTeam';
import { ADMIN_MENU, ADMIN_TABS } from '@/Components/Admin/menu';
import { findAdminRecords } from '@/lib/recordSearch';
import '../../css/admin-theme.css';
import '../../css/admin-hub-preview.css';

const BADGE = { icon: 'fas fa-user-shield', label: 'System Admin' };
const SEARCH = { find: findAdminRecords, placeholder: 'Search people, partners, tribes and pages' };

/**
 * The admin's dashboard on the OKJT kit's shell, with the kit's team features:
 * the admins are the one group of people here who share a dashboard.
 */
export default function AdminKitShell({ children }) {
    return (
        <AdminTeam>
            <KitShell role="admin" menu={ADMIN_MENU} tabs={ADMIN_TABS} homeRoute="admin.dashboard" badge={BADGE} search={SEARCH} team={ADMIN_TEAM}>
                {children}
            </KitShell>
        </AdminTeam>
    );
}
