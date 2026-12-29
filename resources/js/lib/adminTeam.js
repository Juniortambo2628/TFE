import { ADMIN_MENU } from '../Components/Admin/menu.js';

/**
 * The admins working together, for the OKJT kit's panels (who is online,
 * Version history, Share). The server's half is app/AdminTeam.
 */

/** The kit's API paths under /admin, answering with the body as it expects. */
const call = (method) => (path, ...rest) => window.axios[method](`/admin${path}`, ...rest).then((r) => r.data);
export const adminApi = { get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') };

/** The admin's pages. A key is the last part of the address, and what the server's history files a change under. */
export const ADMIN_MODULES = ADMIN_MENU.filter((item) => item.path)
    .map(({ path, label }) => ({ key: path.split('/').pop(), path, label }));

/** The pages with a version history (what the server counts "new" changes for: config/okjt.php). */
export const HISTORY_MODULES = ['content', 'tournaments', 'news', 'announcements', 'ads', 'events', 'settings'];

export const ADMIN_ROLES = [
    { value: 'owner', label: 'Owner', description: 'Everything, including who else is an admin' },
    { value: 'editor', label: 'Editor', description: 'Changes everything except who is an admin' },
    { value: 'viewer', label: 'Viewer', description: 'Looks around, but changes nothing' },
];

/** What a role may do, as the kit's controls ask it. */
export const permissionsFor = (role) => ({ role, isOwner: role === 'owner', canEdit: role === 'owner' || role === 'editor' });
