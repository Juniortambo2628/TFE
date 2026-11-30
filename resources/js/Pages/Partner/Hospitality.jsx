import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { toast } from 'sonner';

import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import SplitEditorLayout from '@/Components/Common/SplitEditorLayout';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import TfeModal from '@/Components/Common/TfeModal';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { formatMoney, formatKickoff } from '@/lib/utils';

import '../../../css/tickets.css';

/**
 * Partner → Hospitality: a ticketing partner's boxes, one match at a time.
 *
 * Add, edit and remove boxes; mark one booked through another channel, or
 * put it back on sale; copy another match's boxes. The fan's own 3D map is
 * the live preview, so the partner sees the row of boxes a fan will see.
 *
 * A box sold through TFE is the fan's order: the server refuses to edit,
 * remove or release it, and this page does not offer to.
 */
const STATUS = {
    available: { label: 'Available', pill: 'tfe-pill--approved' },
    booked_elsewhere: { label: 'Booked elsewhere', pill: 'tfe-pill--pending' },
    sold_here: { label: 'Sold on TFE', pill: 'tfe-pill--info' },
};

/** Inertia visit options: a toast for the server's answer either way. */
const visit = (after) => ({
    preserveScroll: true,
    onSuccess: (page) => {
        if (page.props.flash?.success) toast.success(page.props.flash.success);
        after?.();
    },
    onError: (errors) => toast.error(errors.box || Object.values(errors)[0] || 'That did not work.'),
});

export default function Hospitality({
    auth, fixtures = [], selectedId = null, boxes = [], stats = null, bowl = null, limits = {},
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

    const pickFixture = (id) => router.get(
        route('partner.hospitality.index'),
        { ticket: id },
        { preserveScroll: true, preserveState: false },
    );

    const markBooked = (box) => router.post(route('partner.hospitality.book', [selectedId, box.id]), {}, visit());

    const addButton = fixture && (
        <button
            type="button"
            className="tfe-btn tfe-btn--filled"
            onClick={() => setEditing('new')}
            disabled={full}
            title={full ? `A match can have at most ${maxBoxes} boxes` : undefined}
        >
            <i className="fas fa-plus" aria-hidden="true" /> Add box
        </button>
    );

    return (
        <PartnerLayout user={auth.user}>
            <Head title="Hospitality boxes" />
            <DashboardHero
                role="partner"
                title="Hospitality boxes"
                subtitle="Boxes sold whole, per match: what they seat, what they cost, and which are gone."
                breadcrumbs={[
                    { label: 'Dashboard', href: route('partner.dashboard') },
                    { label: 'Tickets', href: route('partner.tickets.index') },
                    { label: 'Hospitality' },
                ]}
            >
                {/* A child button, not `action`: `action` takes a
                    { label, icon, onClick } object, and an element there
                    rendered an empty, unlabelled button in the toolbar. */}
                {addButton}
            </DashboardHero>

            {fixtures.length === 0 ? (
                <div className="tfe-empty">
                    <div className="tfe-empty__icon"><i className="fas fa-glass-cheers" aria-hidden="true" /></div>
                    <h3 className="tfe-empty__title">No matches yet</h3>
                    <p className="tfe-empty__body">
                        Boxes belong to a match. Once you have a match on sale, its boxes are managed here.
                    </p>
                </div>
            ) : (
                <SplitEditorLayout
                    previewTitle="What fans see"
                    preview={bowl && (
                        <StadiumBowl
                            bowls={bowl}
                            height={320}
                            note="The boxes run in one row along the main stand, in the order listed here."
                        />
                    )}
                >
                    <div className="tfe-editor-stack">
                        <div className="tfe-slab">
                            <div className="tfe-slab__body">
                                <label className="tfe-form-label" htmlFor="hospitality-fixture">Match</label>
                                <select
                                    id="hospitality-fixture"
                                    className="tfe-select"
                                    value={selectedId ?? ''}
                                    onChange={(e) => pickFixture(Number(e.target.value))}
                                >
                                    {fixtures.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.label} · {formatKickoff(f.kickoff_at)} · {f.boxes} box{f.boxes === 1 ? '' : 'es'}
                                        </option>
                                    ))}
                                </select>
                                {fixture && <p className="tfe-form-help">{fixture.venue_name}</p>}
                            </div>
                        </div>

                        {stats && (
                            <div className="tfe-stat-grid">
                                {[
                                    { key: 'boxes', label: `Boxes (of ${maxBoxes})`, value: stats.boxes, icon: 'fas fa-glass-cheers', variant: 'violet' },
                                    { key: 'available', label: 'Available', value: stats.available, icon: 'fas fa-door-open', variant: 'teal' },
                                    { key: 'booked', label: 'Booked', value: stats.booked, icon: 'fas fa-lock', variant: 'amber' },
                                    { key: 'revenue', label: 'Sold on TFE', value: formatMoney(stats.revenue, stats.currency), icon: 'fas fa-coins', variant: 'graph' },
                                ].map((t) => (
                                    <div key={t.key} className={`tfe-tile tfe-tile--${t.variant}`}>
                                        <div className="tfe-tile__head">
                                            <div className="tfe-tile__icon"><i className={t.icon} aria-hidden="true" /></div>
                                        </div>
                                        <p className="tfe-tile__value">{t.value}</p>
                                        <p className="tfe-tile__label">{t.label}</p>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="tfe-slab">
                            <div className="tfe-slab__header hospitality-slab-head">
                                <div>
                                    <h2 className="tfe-slab__title">Boxes</h2>
                                    <p className="tfe-slab__title-sub">
                                        Each is sold whole, at its price. A box sold on TFE is the fan&apos;s order and cannot be changed.
                                    </p>
                                </div>
                                {copySources.length > 0 && !full && (
                                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setCopying(true)}>
                                        <i className="fas fa-copy" aria-hidden="true" /> Copy from another match
                                    </button>
                                )}
                            </div>

                            <div className="tfe-slab__body tfe-slab__body--flush">
                                {boxes.length === 0 ? (
                                    <div className="tfe-empty tfe-empty--inline">
                                        <div className="tfe-empty__icon"><i className="fas fa-glass-cheers" aria-hidden="true" /></div>
                                        <h3 className="tfe-empty__title">No boxes for this match yet</h3>
                                        <p className="tfe-empty__body">
                                            Add the boxes you sell for it{copySources.length > 0 ? ', or copy them from another match' : ''}.
                                            Fans see them on the stadium map and book them whole.
                                        </p>
                                        <div className="tfe-empty__action">{addButton}</div>
                                    </div>
                                ) : (
                                    <div className="table-responsive" tabIndex={0} role="region" aria-label="Boxes">
                                        <table className="tfe-table tfe-table--compact hospitality-table">
                                            <thead>
                                                <tr>
                                                    <th>Box</th>
                                                    <th>Seats</th>
                                                    <th>Price</th>
                                                    <th>Status</th>
                                                    <th><span className="visually-hidden">Actions</span></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {boxes.map((b) => (
                                                    <tr key={b.id}>
                                                        <td><strong>{b.name}</strong></td>
                                                        <td>{b.seats}</td>
                                                        <td>{formatMoney(b.price, currency)}</td>
                                                        <td>
                                                            <span className={`tfe-pill ${STATUS[b.status].pill}`}>{STATUS[b.status].label}</span>
                                                            {b.order && (
                                                                <div className="hospitality-table__order">
                                                                    {b.order.buyer} · <code>{b.order.reference}</code>
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="hospitality-table__actions">
                                                            {b.status !== 'sold_here' && (
                                                                <>
                                                                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setEditing(b)}>
                                                                        Edit
                                                                    </button>
                                                                    {b.status === 'available' ? (
                                                                        <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => markBooked(b)}>
                                                                            Mark booked
                                                                        </button>
                                                                    ) : (
                                                                        <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setReleasing(b)}>
                                                                            Put on sale
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        className="tfe-btn tfe-btn--sm tfe-btn--icon"
                                                                        onClick={() => setRemoving(b)}
                                                                        aria-label={`Remove ${b.name}`}
                                                                    >
                                                                        <i className="fas fa-trash" aria-hidden="true" />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </SplitEditorLayout>
            )}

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
    const { data, setData, post, put, processing, errors } = useForm({
        name: box?.name ?? nextName,
        seats: box?.seats ?? 8,
        price: box?.price ?? '',
    });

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
            <form id="hospitality-box-form" onSubmit={submit} className="tfe-form-grid tfe-form-grid--2">
                <div className="tfe-form-field tfe-form-field--wide">
                    <label className="tfe-form-label" htmlFor="box-name">Name</label>
                    <input
                        id="box-name"
                        type="text"
                        className="tfe-input"
                        value={data.name}
                        maxLength={60}
                        onChange={(e) => setData('name', e.target.value)}
                    />
                    {errors.name && <div className="tfe-form-error">{errors.name}</div>}
                </div>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="box-seats">Seats</label>
                    <input
                        id="box-seats"
                        type="number"
                        min="1"
                        max={maxSeats}
                        className="tfe-input"
                        value={data.seats}
                        onChange={(e) => setData('seats', e.target.value)}
                    />
                    {errors.seats && <div className="tfe-form-error">{errors.seats}</div>}
                </div>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="box-price">Price for the whole box ({currency})</label>
                    <input
                        id="box-price"
                        type="number"
                        min="1"
                        step="0.01"
                        className="tfe-input"
                        value={data.price}
                        onChange={(e) => setData('price', e.target.value)}
                    />
                    {errors.price && <div className="tfe-form-error">{errors.price}</div>}
                </div>
                <p className="tfe-form-help tfe-form-field--wide">
                    Fans book the whole box at this price. A new price applies to bookings from now on.
                </p>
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
