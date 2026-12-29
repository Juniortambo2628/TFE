import React, { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell, Pill } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { formatDay, formatNumber, statusLabel } from '@/lib/utils';

const TONE = { ongoing: 'live', upcoming: 'upcoming', concluded: 'concluded' };

/**
 * Every tournament in config/tournaments.php. One is featured: the one a
 * visitor sees before picking their own.
 */
export default function Tournaments({ tournaments = [], activeTournament }) {
    const { flash } = usePage().props;
    const [status, setStatus] = useState('all');
    const [featuring, setFeaturing] = useState(null);
    const [working, setWorking] = useState(false);
    const featured = tournaments.find((t) => t.id === activeTournament);
    const statuses = [...new Set(tournaments.map((t) => t.status).filter(Boolean))];
    const send = (name, data, done) => router.post(route(name), data, {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setWorking(true),
        onFinish: () => { setWorking(false); done?.(); },
    });

    return (
        <AdminLayout title="Tournaments">
            <CommentedRecords
                on="tournaments"
                hero={{ title: 'Tournaments', subtitle: 'Branding, pictures and venues, one page each.', breadcrumbs: [{ label: 'Tournaments' }] }}
                label="Tournaments"
                figures={[
                    { label: 'Tournaments', value: formatNumber(tournaments.length) },
                    { label: 'Featured', value: featured?.short_name || featured?.name || '—' },
                ]}
                panel={{
                    id: 'tournaments',
                    title: 'Status',
                    icon: 'fa-trophy',
                    items: [
                        { id: 'all', label: 'All tournaments', icon: 'fa-trophy', count: tournaments.length },
                        ...statuses.map((s) => ({ id: s, label: statusLabel(s), icon: 'fa-flag', group: 'Status', count: tournaments.filter((t) => t.status === s).length })),
                    ],
                    activeId: status,
                    onChange: setStatus,
                    footer: 'The featured tournament is what visitors see until they pick their own.',
                }}
                actions={[{
                    id: 'refresh',
                    label: working ? 'Working…' : 'Refresh from Wikipedia',
                    icon: 'fa-rotate',
                    disabled: working,
                    onClick: () => send('admin.tournaments.refresh', {}),
                }]}
                rows={tournaments.filter((t) => status === 'all' || t.status === status)}
                columns={[
                    { id: 'name', label: 'Tournament', primary: true, render: (t) => <NameCell name={t.name} sub={t.tagline} image={t.trophy_image} icon="fa-trophy" /> },
                    { id: 'status', label: 'Status', width: '8rem', phone: true, render: (t) => <Pill tone={TONE[t.status] || 'info'}>{statusLabel(t.status)}</Pill> },
                    { id: 'starts', label: 'Starts', width: '8.5rem', render: (t) => formatDay(t.start_date) || '—' },
                    { id: 'venues', label: 'Venues', width: '6.5rem', align: 'right', render: (t) => formatNumber(t.venue_count) },
                    { id: 'changes', label: 'Edited', width: '6.5rem', align: 'right', render: (t) => (t.override_count ? `${t.override_count} set` : '—') },
                ]}
                record={(t) => ({
                    label: t.name,
                    actions: [
                        { id: 'edit', label: 'Open', icon: 'fa-pen', variant: 'primary', href: route('admin.tournaments.edit', t.id, false) },
                        { id: 'feature', label: 'Feature', icon: 'fa-star', hidden: t.id === activeTournament, onClick: () => setFeaturing(t) },
                    ],
                })}
                card={(t) => ({
                    title: t.name,
                    eyebrow: t.short_name || t.id,
                    desc: t.tagline,
                    accent: t.accent,
                    status: statusLabel(t.status),
                    artwork: t.trophy_image ? { src: t.trophy_image, alt: '', variant: 'float' } : { icon: 'fas fa-trophy' },
                    bgImage: t.organizer_card_bg || undefined,
                    pills: [...(t.id === activeTournament ? ['Featured'] : []), ...(t.hosts || []).slice(0, 3)],
                    meta: [
                        { label: 'Venues', value: formatNumber(t.venue_count) },
                        { label: 'Edited', value: t.override_count ? `${t.override_count} set` : 'Nothing' },
                    ],
                })}
                before={flash?.tournament_refresh_output && <pre className="admin-refresh-output">{flash.tournament_refresh_output}</pre>}
                empty={{ icon: 'fa-trophy', title: 'No tournaments', body: 'Tournaments are set up in the site’s configuration.' }}
            >
                <ConfirmationDialog
                    open={!!featuring}
                    onOpenChange={(open) => !open && setFeaturing(null)}
                    title={`Feature ${featuring?.name}?`}
                    description="Visitors who have not picked a tournament will see this one."
                    confirmText="Feature it"
                    isLoading={working}
                    onConfirm={() => send('admin.tournaments.feature', { tournament: featuring.id }, () => setFeaturing(null))}
                />
            </CommentedRecords>
        </AdminLayout>
    );
}
