import React from 'react';
import RoleLayout from './RoleLayout';
import '../../css/admin-theme.css';
import '../../css/admin-hub-preview.css';

export default function AdminLayout({ title = 'Dashboard', children }) {
    return <RoleLayout title={`${title} | Admin`}>{children}</RoleLayout>;
}
