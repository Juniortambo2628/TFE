import React, { useEffect, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import TfeModal from '@/Components/Common/TfeModal';
import { FieldGrid } from '@/Components/Common/FormFields';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { useTournament } from '@/Context/TournamentContext';
import { formatNumber } from '@/lib/utils';

/** Privacy → icon + copy, shared by the tribe pages. */
export const PRIVACY = {
    public: { icon: 'fa-globe', label: 'Public', blurb: 'Open to everyone' },
    private: { icon: 'fa-lock', label: 'Private', blurb: 'Approval required' },
    invite_only: { icon: 'fa-user-friends', label: 'Invite only', blurb: 'Admins add members' },
};
export const PRIVACY_OPTIONS = Object.entries(PRIVACY).map(([value, p]) => ({ value, label: `${p.label}: ${p.blurb.toLowerCase()}` }));

const FORM = 'tribe-form';
const privacyOf = (t) => PRIVACY[t.privacy] || PRIVACY.public;

/** Where the fan stands with a tribe. */
function Standing({ tribe }) {
    if (tribe.is_member) return <Pill tone="approved">Joined</Pill>;
    if (tribe.has_pending_request) return <Pill tone="pending">Request pending</Pill>;
    return <Pill tone="info">{privacyOf(tribe).label}</Pill>;
}

export default function Tribes({ tribes, stats, activeScope = 'this_and_cross', search = '' }) {
    const { tournament } = useTournament();
    const name = tournament?.short_name || 'this tournament';
    const [creating, setCreating] = useState(false);
    const [leaving, setLeaving] = useState(null);
    const [query, setQuery] = useState(search);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const load = (scope, q) => router.get(route('fan.tribes'), {
        ...(scope === 'this_and_cross' ? {} : { scope }),
        ...(q ? { q } : {}),
    }, { preserveScroll: true, preserveState: true, replace: true, only: ['tribes', 'stats', 'activeScope', 'search'] });
    const onSearch = (q) => {
        setQuery(q);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => load(activeScope, q), 300);
    };

    return (
        <FanLayout title="Tribes">
            <RecordsPage
                hero={{ title: 'Tribes', subtitle: 'Groups of fans who follow the same team, city or trip.', breadcrumbs: [{ label: 'Community' }, { label: 'Tribes' }] }}
                figures={[
                    { label: 'Tribes', value: stats.total_tribes },
                    { label: 'Joined', value: stats.joined_tribes },
                    { label: 'Public', value: stats.public_tribes },
                ]}
                search={{ value: query, onChange: onSearch, placeholder: 'Search tribes…' }}
                panel={{
                    id: 'tribes',
                    title: 'Show',
                    icon: 'fa-layer-group',
                    activeId: activeScope,
                    onChange: (scope) => load(scope, query),
                    items: [
                        { id: 'this_and_cross', label: `${name} and open`, icon: 'fa-layer-group' },
                        { id: 'this', label: `Only ${name}`, icon: 'fa-trophy' },
                        { id: 'cross', label: 'Every tournament', icon: 'fa-globe' },
                        { id: 'all', label: 'Every tribe', icon: 'fa-users' },
                    ],
                }}
                view="cards"
                label="Tribes"
                rows={tribes}
                columns={[
                    { id: 'name', label: 'Tribe', primary: true, render: (t) => <NameCell name={t.name} sub={t.description || 'A community for football fans.'} image={t.banner} icon={privacyOf(t).icon} /> },
                    { id: 'for', label: 'For', width: '9rem', render: (t) => t.tournament_short || 'Every tournament' },
                    { id: 'members', label: 'Members', width: '7rem', align: 'right', render: (t) => formatNumber(t.member_count) },
                    { id: 'posts', label: 'Discussions', width: '7rem', align: 'right', render: (t) => formatNumber(t.posts_count) },
                    { id: 'standing', label: 'You', width: '9rem', phone: true, render: (t) => <Standing tribe={t} /> },
                ]}
                card={(t) => ({
                    href: route('fan.tribes.show', t.id),
                    title: t.name,
                    desc: t.description || 'A community for football fans.',
                    eyebrow: t.is_member ? 'Joined' : t.has_pending_request ? 'Request pending' : privacyOf(t).label,
                    cover: t.banner || undefined,
                    artwork: t.banner ? undefined : { icon: `fas ${privacyOf(t).icon}` },
                    meta: [
                        { label: 'Members', value: formatNumber(t.member_count) },
                        { label: 'Discussions', value: formatNumber(t.posts_count) },
                    ],
                })}
                record={(t) => ({
                    label: t.name,
                    actions: [
                        { id: 'open', label: t.is_member ? 'Open' : 'View', icon: t.is_member ? 'fa-arrow-right' : 'fa-eye', variant: t.is_member ? 'primary' : undefined, href: route('fan.tribes.show', t.id, false) },
                        {
                            id: 'join',
                            label: t.privacy === 'private' ? 'Ask to join' : 'Join',
                            icon: 'fa-sign-in-alt',
                            variant: 'primary',
                            hidden: t.is_member || t.has_pending_request || t.privacy === 'invite_only',
                            onClick: () => router.post(route('fan.tribes.join', t.id), {}, { preserveScroll: true }),
                        },
                        { id: 'leave', label: 'Leave', icon: 'fa-sign-out-alt', variant: 'danger', hidden: !t.is_member, onClick: () => setLeaving(t) },
                    ],
                })}
                actions={[{ id: 'new', label: 'New tribe', icon: 'fa-plus', variant: 'primary', onClick: () => setCreating(true) }]}
                empty={search
                    ? { icon: 'fa-layer-group', title: 'No tribes match that search', body: 'Try another name, or look in every tribe.' }
                    : { icon: 'fa-layer-group', title: 'No tribes here yet', body: 'Start the first one from the toolbar.' }}
            >
                {creating && <TribeDialog tournament={name} onClose={() => setCreating(false)} />}
                <ConfirmationDialog
                    open={!!leaving}
                    onOpenChange={(open) => !open && setLeaving(null)}
                    title={leaving ? `Leave ${leaving.name}?` : 'Leave this tribe?'}
                    description={leaving?.privacy === 'public' ? 'You can join again at any time.' : 'To come back, an admin has to let you in again.'}
                    onConfirm={() => router.post(route('fan.tribes.leave', leaving.id), {}, { preserveScroll: true, onFinish: () => setLeaving(null) })}
                    confirmText="Leave"
                    variant="destructive"
                />
            </RecordsPage>
        </FanLayout>
    );
}

function TribeDialog({ tournament, onClose }) {
    const form = useForm({ name: '', description: '', privacy: 'public', cross_tournament: false });
    return (
        <TfeModal
            open
            onClose={onClose}
            label="Tribes"
            title="New tribe"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={form.processing}>
                        {form.processing ? 'Creating…' : 'Create tribe'}
                    </button>
                </>
            )}
        >
            <form id={FORM} onSubmit={(e) => { e.preventDefault(); form.post(route('fan.tribes.store'), { onSuccess: onClose }); }}>
                <FieldGrid form={form} prefix="tribe" columns={2} fields={[
                    { name: 'name', label: 'Tribe name', required: true, placeholder: 'e.g. Kenya Ultras', wide: true },
                    { name: 'description', label: 'Description', type: 'textarea', rows: 3, placeholder: 'What is this community about?', wide: true },
                    { name: 'privacy', label: 'Privacy', type: 'select', options: PRIVACY_OPTIONS, wide: true },
                    { name: 'cross_tournament', label: 'Open to fans of every tournament', type: 'check', wide: true, help: `Leave it off to keep the tribe to ${tournament}.` },
                ]} />
            </form>
        </TfeModal>
    );
}
