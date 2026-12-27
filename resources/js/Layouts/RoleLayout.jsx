import React from 'react';
import { Head } from '@inertiajs/react';

/**
 * What a dashboard page wraps itself in: its title. The frame (sidebar,
 * header, tab bar) is not here: app.jsx mounts it once per role, above the
 * page, so moving between pages never rebuilds it (Layouts/*KitShell).
 */
export default function RoleLayout({ title, children }) {
    return (
        <>
            {title && <Head title={title} />}
            {children}
        </>
    );
}
