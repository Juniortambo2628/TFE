import React from 'react';
import { router, usePage } from '@inertiajs/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { VersionHistoryDrawer } from '@okjt/dashboard';
import { MessageHost, PermissionsProvider } from '@okjt/ui';
import { ADMIN_MODULES, ADMIN_ROLES, HISTORY_MODULES, adminApi, permissionsFor } from '@/lib/adminTeam';

const client = new QueryClient();

/**
 * The kit's Version history, on every page's changes where the page has none
 * of its own. The page asks the server for its data again before it is drawn
 * anew.
 */
function HistoryDrawer({ open, onClose, module, onRestored }) {
    return (
        <AnimatePresence>
            {open && (
                <VersionHistoryDrawer
                    module={HISTORY_MODULES.includes(module) ? module : null}
                    onClose={onClose}
                    onRestored={() => router.reload({ onFinish: onRestored })}
                />
            )}
        </AnimatePresence>
    );
}

/** What KitShell gives the kit when the people of a dashboard work together. */
export const ADMIN_TEAM = {
    dashboard: { api: adminApi, modules: ADMIN_MODULES, roles: ADMIN_ROLES, anonymousName: 'Someone' },
    shell: { headerActions: ['online', 'share', 'history'], HistoryDrawer, ShareModal: null },
};

/** Around the admin's shell: what this admin may do, and the kit's own messages. */
export default function AdminTeam({ children }) {
    const role = usePage().props.auth?.adminRole;
    return (
        <QueryClientProvider client={client}>
            <PermissionsProvider value={permissionsFor(role)}>
                {children}
                <MessageHost />
            </PermissionsProvider>
        </QueryClientProvider>
    );
}
