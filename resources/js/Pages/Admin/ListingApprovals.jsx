import React, { useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { NameCell } from '@/Components/Common/RecordsPage';
import CommentedRecords from '@/Components/Admin/CommentedRecords';
import TfeModal from '@/Components/Common/TfeModal';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { formatMoney, titleCase } from '@/lib/utils';

const price = (l) => (Number(l.base_price) > 0 ? formatMoney(l.base_price, l.currency) : 'Free');

/**
 * What partners have on offer now. Partners publish for themselves (Sprint
 * 42), so this is where a listing that breaks policy is taken down, with a
 * note the partner reads, and put back once it is fixed.
 */
export default function ListingApprovals({ listings = [], filter_status: status = 'live', counts = {} }) {
    const [text, setText] = useState('');
    const [type, setType] = useState('all');
    const [takingDown, setTakingDown] = useState(null);
    const [notes, setNotes] = useState('');
    const [restoring, setRestoring] = useState(null);
    const [busy, setBusy] = useState(false);
    const live = status === 'live';
    const shown = useMemo(() => {
        const find = text.trim().toLowerCase();
        return listings.filter((l) => (type === 'all' || l.type === type)
            && `${l.name} ${l.publisher_name || ''}`.toLowerCase().includes(find));
    }, [listings, type, text]);

    const close = () => { setTakingDown(null); setNotes(''); };
    const send = (name, listing, data, done) => router.post(route(name, listing.id), data, {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setBusy(true),
        onSuccess: done,
        onFinish: () => setBusy(false),
    });

    return (
        <AdminLayout title="Listing safety">
            <CommentedRecords
                on="listing-approvals"
                hero={{ title: 'Listing safety', subtitle: 'What partners have on offer. Take down what breaks policy.', breadcrumbs: [{ label: 'Listing safety' }] }}
                label="Listings"
                figures={[
                    { label: 'Live', value: counts.live ?? 0 },
                    { label: 'Taken down', value: counts.taken_down ?? 0 },
                ]}
                panel={{
                    id: 'listing-safety',
                    title: 'Status',
                    icon: 'fa-shield-alt',
                    items: [
                        { id: 'live', label: 'Live', icon: 'fa-circle-check', count: counts.live ?? 0 },
                        { id: 'taken_down', label: 'Taken down', icon: 'fa-ban', count: counts.taken_down ?? 0 },
                    ],
                    activeId: status,
                    onChange: (id) => router.get(route('admin.listing-approvals.index', { status: id }), {}, { preserveScroll: true, preserveState: true, replace: true }),
                }}
                search={{ value: text, onChange: setText, placeholder: 'Search listings or partners' }}
                filters={[{
                    name: 'type',
                    title: 'Kind of listing',
                    value: type,
                    onChange: setType,
                    options: [{ value: 'all', label: 'Any kind' }, ...[...new Set(listings.map((l) => l.type))].map((t) => ({ value: t, label: titleCase(t) }))],
                }]}
                rows={shown}
                columns={[
                    { id: 'name', label: 'Listing', primary: true, render: (l) => <NameCell name={l.name} sub={live ? l.publisher_name : l.moderation_notes || l.publisher_name} image={l.hero_image} icon="fa-tag" /> },
                    { id: 'type', label: 'Kind', width: '6rem', render: (l) => titleCase(l.type) },
                    { id: 'tournament', label: 'Tournament', width: '8.5rem', render: (l) => l.tournament_name || 'Any' },
                    { id: 'price', label: 'Price', width: '7.5rem', align: 'right', phone: true, render: price },
                    { id: 'updated', label: 'Changed', width: '13rem', render: (l) => l.updated_at },
                ]}
                record={(l) => ({
                    label: l.name,
                    actions: [
                        { id: 'view', label: 'See it', icon: 'fa-eye', hidden: !live, href: route('listings.show', l.id, false) },
                        live
                            ? { id: 'down', label: 'Take down', icon: 'fa-ban', variant: 'danger', onClick: () => setTakingDown(l) }
                            : { id: 'up', label: 'Put back', icon: 'fa-rotate-left', variant: 'primary', onClick: () => setRestoring(l) },
                    ],
                })}
                card={(l) => ({
                    title: l.name,
                    eyebrow: [titleCase(l.type), l.tournament_name].filter(Boolean).join(' · '),
                    desc: `By ${l.publisher_name}`,
                    accent: '#3b82f6',
                    cover: l.hero_image || undefined,
                    artwork: l.hero_image ? undefined : { icon: 'fas fa-tag' },
                    meta: [
                        { label: 'Price', value: price(l) },
                        { label: 'Changed', value: l.updated_at },
                    ],
                })}
                empty={{ icon: 'fa-shield-alt', title: live ? 'No listings here' : 'Nothing taken down', body: 'Clear the search or filters to see more.' }}
            >
                <TfeModal
                    open={!!takingDown}
                    title={takingDown?.name || ''}
                    label="Take down"
                    onClose={close}
                    closeOnBackdrop={false}
                    footer={(
                        <>
                            <button type="button" className="tfe-btn" onClick={close} disabled={busy}>Cancel</button>
                            <button type="submit" form="take-down" className="tfe-btn tfe-btn--filled" disabled={busy || !notes.trim()}>
                                {busy ? 'Taking down…' : 'Take down'}
                            </button>
                        </>
                    )}
                >
                    <form id="take-down" onSubmit={(e) => { e.preventDefault(); send('admin.listing-approvals.reject', takingDown, { notes }, close); }}>
                        <div className="tfe-form-field">
                            <label className="tfe-form-label" htmlFor="td-notes">Why it breaks policy</label>
                            <textarea id="td-notes" className="tfe-textarea" rows={6} required value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Name the rule and what needs to change." />
                            <p className="tfe-form-help">The partner reads this note as you write it.</p>
                        </div>
                    </form>
                </TfeModal>
                <ConfirmationDialog
                    open={!!restoring}
                    onOpenChange={(open) => !open && setRestoring(null)}
                    title={`Put “${restoring?.name || ''}” back?`}
                    description="Fans can see and book it again straight away."
                    confirmText="Put back"
                    isLoading={busy}
                    onConfirm={() => send('admin.listing-approvals.approve', restoring, {}, () => setRestoring(null))}
                />
            </CommentedRecords>
        </AdminLayout>
    );
}
