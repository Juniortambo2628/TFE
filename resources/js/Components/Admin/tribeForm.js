/** What an admin can change about a tribe (RecordFormDialog), from the list or its own page. */
export const PRIVACY = [
    { value: 'public', label: 'Public', icon: 'fa-globe' },
    { value: 'private', label: 'Private', icon: 'fa-lock' },
    { value: 'invite_only', label: 'Invite only', icon: 'fa-envelope' },
];
export const privacyLabel = (value) => PRIVACY.find((p) => p.value === value)?.label || value;

export const tribeFields = (tournaments) => [
    { name: 'name', label: 'Name', required: true, wide: true },
    { name: 'description', label: 'Description', type: 'textarea', rows: 4, wide: true },
    { name: 'privacy', label: 'Who can join', type: 'select', options: PRIVACY },
    {
        name: 'tournament_id',
        label: 'Tournament',
        type: 'select',
        options: [{ value: '', label: 'Every tournament' }, ...tournaments.map((t) => ({ value: t.id, label: t.name }))],
        help: 'Fans following another tournament do not see it.',
    },
    { name: 'forum_enabled', label: 'Members can post', type: 'check', initial: true },
];
