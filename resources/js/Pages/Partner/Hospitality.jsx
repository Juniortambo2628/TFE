import React, { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { toast } from 'sonner';

import PartnerLayout from '@/Layouts/PartnerLayout';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import { FieldGrid } from '@/Components/Common/FormFields';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { matchPanel } from '@/Components/Partner/matchPanel';
import { formatMoney, formatKickoff } from '@/lib/utils';

/**
 * Partner → Hospitality: a ticketing partner's boxes, one match at a time.
 *
 * Add, edit and remove boxes; mark one booked through another channel, or
 * put it back on sale; copy another match's boxes. The other view is the
 * fan's own 3D map, with the row of boxes a fan will see.
 *
 * A box sold through TFE is the fan's order: the server refuses to edit,
 * remove or release it, and this page does not offer to.
 */
const STATUS = {
    available: { label: 'Available', tone: 'approved' },
    booked_elsewhere: { label: 'Booked elsewhere', tone: 'pending' },
    sold_here: { label: 'Sold on TFE', tone: 'info' },
};

/** Inertia visit options. The page itself shows the server's good news; a refusal is shown here. */
const visit = (after) => ({
    preserveScroll: true,
    preserveState: true,
    onSuccess: () => after?.(),
    onError: (errors) => toast.error(errors.box || Object.values(errors)[0] || 'That did not work.'),
});

export default function Hospitality({
    fixtures = [], selectedId = null, boxes = [], stats = null, bowl = null, limits = {},
}) {
    const fixture = fixtures.find((f) => f.id === selectedId) || null;
    const currency = fixture?.currency || 'USD';
    const maxBoxes = limits.boxes ?? 24;
    const full = boxes.length >= maxBoxes;
    const copySources = fixtures.filter((f) => f.id !== selectedId && f.boxes > 0);

    // 'new' | a box | null
    const [editing, setEditing] = useState(null);
    const [copying, setCopying] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [releasing, setReleasing] = useState(null);

    const markBooked = (box) => router.post(route('partner.hospitality.book', [selectedId, box.id]), {}, visit());

    return (
        <PartnerLayout title="Hospitality">
            <RecordsPage
                hero={{ title: 'Hospitality', subtitle: 'Boxes sold whole: what they seat, what they cost and which are gone.', breadcrumbs: [{ label: 'Hospitality' }] }}
                label="Boxes"
                figures={stats && [
                    { label: `Boxes (of ${maxBoxes})`, value: stats.boxes },
                    { label: 'Available', value: stats.available },
                    { label: 'Booked', value: stats.booked },
                    { label: 'Sold on TFE', value: formatMoney(stats.revenue, stats.currency) },
                ]}
                panel={matchPanel({ routeName: 'partner.hospitality.index', fixtures, selectedId, count: (f) => f.boxes })}
                cardTitle={fixture ? fixture.label : 'Hospitality'}
                cardDescription={fixture && `${formatKickoff(fixture.kickoff_at)} · ${fixture.venue_name}`}
                actions={fixture ? [
                    { id: 'add', label: full ? `Full (${maxBoxes} boxes)` : 'Add box', icon: 'fa-plus', variant: 'primary', disabled: full, onClick: () => setEditing('new') },
                    { id: 'copy', label: 'Copy from another match', icon: 'fa-copy', hidden: !copySources.length || full, onClick: () => setCopying(true) },
                ] : []}
                extraView={bowl && {
                    value: 'map',
                    icon: 'fa-map',
                    label: 'What fans see',
                    render: () => <StadiumBowl bowls={bowl} height={420} note="The boxes run in one row along the main stand, in the order listed." />,
                }}
                rows={boxes}
                columns={[
                    { id: 'name', label: 'Box', primary: true, render: (b) => <NameCell name={b.name} sub={b.order ? `${b.order.buyer} · ${b.order.reference}` : undefined} icon="fa-glass-cheers" /> },
                    { id: 'seats', label: 'Seats', width: '6rem', align: 'right', render: (b) => b.seats },
                    { id: 'price', label: 'Price', width: '9rem', align: 'right', render: (b) => formatMoney(b.price, currency) },
                    { id: 'status', label: 'Status', width: '10rem', phone: true, render: (b) => <Pill tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Pill> },
                ]}
                record={(b) => ({
                    label: b.status === 'sold_here' ? `${b.name}: a fan’s order, so it stays as it is` : b.name,
                    actions: b.status === 'sold_here' ? [] : [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(b) },
                        { id: 'book', label: 'Mark booked', icon: 'fa-lock', hidden: b.status !== 'available', onClick: () => markBooked(b) },
                        { id: 'release', label: 'Put on sale', icon: 'fa-lock-open', hidden: b.status === 'available', onClick: () => setReleasing(b) },
                        { id: 'remove', label: 'Remove', icon: 'fa-trash', variant: 'danger', onClick: () => setRemoving(b) },
                    ],
                })}
                empty={fixture ? {
                    icon: 'fa-glass-cheers',
                    title: 'No boxes for this match yet',
                    body: `Add one from the toolbar${copySources.length ? ', or copy them from another match' : ''}. Fans see them on the stadium map and book them whole.`,
                } : { icon: 'fa-glass-cheers', title: 'No matches yet', body: 'Once you have a match on sale, its boxes are managed here.' }}
            />

            {/* Mounted only while open and keyed on the box: useForm reads
                its initial values on first mount only (CLAUDE.md). */}
            {editing && (
                <BoxFormModal
                    key={editing === 'new' ? 'new' : editing.id}
                    box={editing === 'new' ? null : editing}
                    ticketId={selectedId}
                    currency={currency}
                    nextName={`Skybox ${Math.max(0, ...boxes.map((b) => Number(b.code) || 0)) + 1}`}
                    maxSeats={limits.seats ?? 40}
                    onClose={() => setEditing(null)}
                />
            )}

            {copying && (
                <CopyModal
                    ticketId={selectedId}
                    sources={copySources}
                    onClose={() => setCopying(false)}
                />
            )}

            <ConfirmationDialog
                open={!!removing}
                onOpenChange={(open) => !open && setRemoving(null)}
                title={removing ? `Remove ${removing.name}?` : ''}
                description={removing?.status === 'booked_elsewhere'
                    ? 'It is marked booked elsewhere. Removing it takes it off the map for this match; that booking is yours to honour.'
                    : 'It comes off the stadium map for this match. You can add it again later.'}
                confirmText="Remove box"
                onConfirm={() => router.delete(
                    route('partner.hospitality.destroy', [selectedId, removing.id]),
                    visit(() => setRemoving(null)),
                )}
            />

            <ConfirmationDialog
                open={!!releasing}
                onOpenChange={(open) => !open && setReleasing(null)}
                title={releasing ? `Put ${releasing.name} back on sale?` : ''}
                description="Fans will be able to book it on TFE again. Only do this if the other booking has fallen through."
                confirmText="Put on sale"
                onConfirm={() => router.delete(
                    route('partner.hospitality.release', [selectedId, releasing.id]),
                    visit(() => setReleasing(null)),
                )}
            />
        </PartnerLayout>
    );
}

function BoxFormModal({ box, ticketId, currency, nextName, maxSeats, onClose }) {
    const isEdit = !!box;
    const form = useForm({
        name: box?.name ?? nextName,
        seats: box?.seats ?? 8,
        price: box?.price ?? '',
    });
    const { data, post, put, processing } = form;

    const submit = (e) => {
        e.preventDefault();
        const opts = visit(onClose);
        delete opts.onError; // field errors show under their fields

        if (isEdit) put(route('partner.hospitality.update', [ticketId, box.id]), opts);
        else post(route('partner.hospitality.store', ticketId), opts);
    };

    return (
        <TfeModal
            open
            fit
            onClose={onClose}
            label={isEdit ? 'Editing box' : 'New box'}
            title={data.name || 'Hospitality box'}
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form="hospitality-box-form" className="tfe-btn tfe-btn--filled" disabled={processing}>
                        {isEdit ? 'Save box' : 'Add box'}
                    </button>
                </>
            )}
        >
            <form id="hospitality-box-form" onSubmit={submit}>
                <FieldGrid
                    form={form}
                    prefix="box"
                    fields={[
                        { name: 'name', label: 'Name', maxLength: 60, wide: true },
                        { name: 'seats', label: 'Seats', type: 'number', min: 1, max: maxSeats },
                        { name: 'price', label: `Price for the whole box (${currency})`, type: 'number', min: 1, step: '0.01', help: 'A new price applies to bookings from now on.' },
                    ]}
                />
            </form>
        </TfeModal>
    );
}

function CopyModal({ ticketId, sources, onClose }) {
    const { data, setData, post, processing, errors } = useForm({ from_ticket_id: sources[0]?.id ?? '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('partner.hospitality.copy', ticketId), visit(onClose));
    };

    return (
        <TfeModal
            open
            fit
            onClose={onClose}
            label="Copy boxes"
            title="Copy from another match"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form="hospitality-copy-form" className="tfe-btn tfe-btn--filled" disabled={processing}>
                        Copy boxes
                    </button>
                </>
            )}
        >
            <form id="hospitality-copy-form" onSubmit={submit}>
                <label className="tfe-form-label" htmlFor="copy-from">Copy the boxes of</label>
                <select
                    id="copy-from"
                    className="tfe-select"
                    value={data.from_ticket_id}
                    onChange={(e) => setData('from_ticket_id', Number(e.target.value))}
                >
                    {sources.map((f) => (
                        <option key={f.id} value={f.id}>
                            {f.label} · {formatKickoff(f.kickoff_at)} · {f.boxes} box{f.boxes === 1 ? '' : 'es'}
                        </option>
                    ))}
                </select>
                {errors.from_ticket_id && <div className="tfe-form-error">{errors.from_ticket_id}</div>}
                <p className="tfe-form-help">
                    Names, seats and prices are copied; bookings are not. Boxes this match already has, by name, are
                    skipped.
                </p>
            </form>
        </TfeModal>
    );
}
