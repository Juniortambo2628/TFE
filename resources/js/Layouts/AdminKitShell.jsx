import React from 'react';
import KitShell from './KitShell';
import { ADMIN_MENU, ADMIN_TABS } from '@/Components/Admin/AdminSidebar';
import { findAdminRecords } from '@/lib/adminSearch';
import '../../css/admin-theme.css';
import '../../css/admin-approvals.css';
import '../../css/admin-hub-preview.css';

const BADGE = { icon: 'fas fa-user-shield', label: 'System Admin' };
const SEARCH = { find: findAdminRecords, placeholder: 'Search people, partners, tribes and pages' };

/**
 * The admin's dashboard on the OKJT kit's shell (kit migration phase 4, the
 * third role moved). Its pages move onto Components/Common/DashboardPage one
 * by one; the rest render as they did, inside the new frame.
 */
export default function AdminKitShell({ children }) {
    return (
        <KitShell role="admin" menu={ADMIN_MENU} tabs={ADMIN_TABS} homeRoute="admin.dashboard" badge={BADGE} search={SEARCH}>
            {children}
        </KitShell>
    );
}
