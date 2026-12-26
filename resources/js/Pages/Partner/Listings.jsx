import React, { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import TournamentPill from '@/Components/Common/TournamentPill';
import CapacityBar from '@/Components/Common/CapacityBar';
import ModalRow from '@/Components/Common/ModalRow';
import TfeModal from '@/Components/Common/TfeModal';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import ImageUpload from '@/Components/Common/ImageUpload';
import { formatMoney } from '@/lib/utils';
import { toLocalInput } from '@/lib/schedule';

/**
 * Publish tab — partner authors their own listings.
 *
 * No admin review: a saved listing goes live immediately. The partner
 * controls visibility with the Published / Hidden toggle. The create/edit
 * form is contextual — the trip fields (nights, flight class, accommodation)
 * only appear for Package / Tour listings, so a finance/airline/betting
 * partner authoring an Offer isn't asked to fill them.
 */

// Which listing type a partner sees by default, by partner_type. Package =
// full trip (travel-style); Offer = a simple priced product (finance, airline
// fares, betting promos, sponsorships).
const DEFAULT_TYPE = {
    travel_agent: 'package',
    destination: 'package',
    event_organiser: 'event',
    hotel_provider: 'package',
    finance_partner: 'offer',
    airline: 'offer',
    sponsor: 'offer',
    club: 'offer',
    federation: 'offer',
    school_community: 'program',
};

// Trip fields only make sense for a packaged trip (or a multi-night tour).
const showsNights = (type) => type === 'package' || type === 'tour';
const showsTravel = (type) => type === 'package';

export default function Listings({ listings = [], tournaments = [], status_counts, partner_type }) {
    const [editing, setEditing] = useState(null); // null | 'new' | listing.id
    const [filter, setFilter] = useState('all');
    const [deleting, setDeleting] = useState(null); // the listing being asked about
    const [busy, setBusy] = useState(false);

    const destroy = () => router.delete(route('partner.listings.destroy', deleting.id), {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => { setBusy(false); setDeleting(null); },
    });

    const filtered = filter === 'all'
        ? listings
        : filter === 'published'
            ? listings.filter((l) => l.is_active)
            : listings.filter((l) => !l.is_active);

    const stateChip = (l) => {
        const s = l.is_active
            ? { bg: 'rgba(16,185,129,0.15)', color: '#10b981', label: 'Published' }
            : { bg: 'rgba(148,163,184,0.15)', color: '#94a3b8', label: 'Hidden' };
        return (
            <span className="px-2 py-1 small fw-semibold" style={{ background: s.bg, color: s.color, borderRadius: 999 }}>
                {s.label}
            </span>
        );
    };

    return (
        <PartnerLayout title="Publish — Listings">
            <DashboardHero
                role="partner"
                title="Publish"
                subtitle="Author your own listings. They go live the moment you publish — no review needed."
            />

            <div className="tfe-stat-grid mt-4">
                {[
                    { key: 'total',     label: 'Total',     variant: 'blue',   icon: 'fas fa-tags' },
                    { key: 'published', label: 'Published', variant: 'teal',   icon: 'fas fa-circle-check' },
                    { key: 'hidden',    label: 'Hidden',    variant: 'amber',  icon: 'fas fa-eye-slash' },
                    { key: 'sold_out',  label: 'Sold out',  variant: 'rose',   icon: 'fas fa-ban' },
                ].map(({ key, label, variant, icon }) => (
                    <div key={key} className={`tfe-tile tfe-tile--${variant}`}>
                        <div className="tfe-tile__head">
                            <div className="tfe-tile__icon"><i className={icon} /></div>
                        </div>
                        <div className="tfe-tile__value">{status_counts?.[key] || 0}</div>
                        <div className="tfe-tile__label">{label}</div>
                    </div>
                ))}
            </div>

            <div className="tfe-slab mt-4">
                <div className="tfe-slab__header flex-wrap gap-3">
                    <h3 className="tfe-slab__title">
                        <i className="fas fa-tags me-2" aria-hidden="true"></i>
                        Your listings
                    </h3>
                    <div className="d-flex gap-2 flex-wrap">
                        {['all', 'published', 'hidden'].map((f) => (
                            <button
                                key={f}
                                type="button"
                                className={`tfe-btn tfe-btn--sm${filter === f ? ' is-active' : ''}`}
                                aria-pressed={filter === f}
                                onClick={() => setFilter(f)}
                            >
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="tfe-btn tfe-btn--sm tfe-btn--filled"
                            onClick={() => setEditing('new')}
                        >
                            <i className="fas fa-plus" /> New listing
                        </button>
                    </div>
                </div>

                <div className="tfe-slab__body">
                    {filtered.length === 0 ? (
                        <div className="tfe-empty">
                            <div className="tfe-empty__icon"><i className="fas fa-box-open" /></div>
                            <h4 className="tfe-empty__title">Nothing here yet</h4>
                            <p className="tfe-empty__body">Create your first listing to start selling on the platform.</p>
                        </div>
                    ) : (
                        <div className="table-responsive" tabIndex={0} role="region" aria-label="Your listings">
                            <table className="tfe-table">
                                <thead>
                                    <tr>
                                        <th>Listing</th>
                                        <th>Tournament</th>
                                        <th>Price</th>
                                        <th>Capacity</th>
                                        <th>Status</th>
                                        <th>Updated</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((l) => (
                                        <tr key={l.id}>
                                            <td>
                                                <div className="fw-semibold">{l.name}</div>
                                                <div className="text-white-50 small text-capitalize">
                                                    {l.type}{showsNights(l.type) && l.nights ? ` • ${l.nights}n` : ''}
                                                    {showsTravel(l.type) && l.flight_class ? ` • ${l.flight_class}` : ''}
                                                </div>
                                            </td>
                                            <td><TournamentPill tournamentId={l.tournament_id} shortName={l.tournament_name} /></td>
                                            <td>{formatMoney(l.base_price, l.currency)}</td>
                                            <td style={{ minWidth: 140 }}>
                                                {l.capacity ? (
                                                    <CapacityBar sold={l.sold_count} capacity={l.capacity} pct={l.availability_pct} />
                                                ) : (
                                                    <span className="text-white-50 small">Unlimited</span>
                                                )}
                                            </td>
                                            <td>{stateChip(l)}</td>
                                            <td className="text-white-50 small">{l.updated_at}</td>
                                            <td className="text-end">
                                                <div className="d-inline-flex gap-2 flex-wrap justify-content-end">
                                                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setEditing(l.id)}>
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`tfe-btn tfe-btn--sm${l.is_active ? '' : ' tfe-btn--filled'}`}
                                                        onClick={() => router.post(route('partner.listings.toggle', l.id), {}, { preserveScroll: true })}
                                                    >
                                                        {l.is_active ? 'Hide' : 'Publish'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="tfe-btn tfe-btn--sm"
                                                        onClick={() => setDeleting(l)}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {editing !== null && (
                <ListingFormModal
                    listing={editing === 'new' ? null : listings.find((l) => l.id === editing)}
                    tournaments={tournaments}
                    partnerType={partner_type}
                    onClose={() => setEditing(null)}
                />
            )}

            <ConfirmationDialog
                open={!!deleting}
                onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title={`Delete "${deleting?.name || ''}"?`}
                description="It comes off your hub for good. To take it down for now, use Hide instead."
                confirmText="Delete"
                variant="destructive"
                onConfirm={destroy}
                isLoading={busy}
            />
        </PartnerLayout>
    );
}

function ListingFormModal({ listing, tournaments, partnerType, onClose }) {
    const isEdit = !!listing;
    const form = useForm({
        tournament_id: listing?.tournament_id || tournaments[0]?.id || '',
        type: listing?.type || DEFAULT_TYPE[partnerType] || 'offer',
        name: listing?.name || '',
        description: listing?.description || '',
        hero_image: listing?.hero_image || '',
        hero_image_file: null,
        base_price: listing?.base_price || '',
        currency: listing?.currency || 'USD',
        nights: listing?.nights || 7,
        flight_class: listing?.flight_class || 'economy',
        accommodation_level: listing?.accommodation_level || '3-star',
        capacity: listing?.capacity || '',
        starts_at: toLocalInput(listing?.starts_at),
        ends_at: toLocalInput(listing?.ends_at),
        location: listing?.location || '',
        is_active: listing?.is_active ?? true,
    });
    const { data, setData, processing, errors } = form;

    const save = (e, active) => {
        e.preventDefault();
        // transform() runs at submit time, so the just-clicked publish/hide
        // choice and PUT method-spoofing (needed for multipart file uploads)
        // are applied to the payload reliably despite setData being async.
        form.transform((d) => ({ ...d, is_active: active, ...(isEdit ? { _method: 'put' } : {}) }));
        form.post(
            isEdit ? route('partner.listings.update', listing.id) : route('partner.listings.store'),
            { preserveScroll: true, forceFormData: true, onSuccess: onClose },
        );
    };

    return (
        <TfeModal
            open
            onClose={onClose}
            size="lg"
            label={isEdit ? 'Editing listing' : 'New listing'}
            title={data.name || (isEdit ? 'Edit listing' : 'New listing')}
            tabs={[
                { id: 'details', label: 'Details', icon: 'fas fa-circle-info', content: (
                    <div className="tfe-form-grid tfe-form-grid--2">
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Tournament</label>
                            <select className="tfe-select" value={data.tournament_id} onChange={(e) => setData('tournament_id', e.target.value)}>
                                {tournaments.map((t) => (
                                    <option key={t.id} value={t.id}>{t.short_name || t.name}</option>
                                ))}
                            </select>
                            {errors.tournament_id && <div className="tfe-form-error">{errors.tournament_id}</div>}
                        </div>

                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Type</label>
                            <select className="tfe-select" value={data.type} onChange={(e) => setData('type', e.target.value)}>
                                <option value="package">Package (full trip)</option>
                                <option value="offer">Offer (single product)</option>
                                <option value="event">Event</option>
                                <option value="tour">Tour</option>
                                <option value="program">Program (schools + communities)</option>
                            </select>
                            <div className="tfe-form-help">
                                {showsTravel(data.type)
                                    ? 'Package includes flights + stay + nights.'
                                    : showsNights(data.type)
                                        ? 'Multi-night tour — set the number of nights.'
                                        : 'A simple priced offer (fare, financing, promo, sponsorship).'}
                            </div>
                        </div>

                        <div className="tfe-form-field tfe-form-field--wide">
                            <label className="tfe-form-label">Name</label>
                            <input type="text" className="tfe-input" value={data.name} onChange={(e) => setData('name', e.target.value)} />
                            {errors.name && <div className="tfe-form-error">{errors.name}</div>}
                        </div>

                        <div className="tfe-form-field tfe-form-field--wide">
                            <label className="tfe-form-label">Description</label>
                            <textarea className="tfe-textarea" rows={4} value={data.description} onChange={(e) => setData('description', e.target.value)} />
                            {errors.description && <div className="tfe-form-error">{errors.description}</div>}
                        </div>
                    </div>
                ) },

                { id: 'pricing', label: 'Pricing', icon: 'fas fa-tag', content: (
                    <div className="tfe-form-grid tfe-form-grid--3">
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Base price</label>
                            <input type="number" className="tfe-input" value={data.base_price} onChange={(e) => setData('base_price', e.target.value)} />
                            {errors.base_price && <div className="tfe-form-error">{errors.base_price}</div>}
                        </div>
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Currency</label>
                            <input type="text" className="tfe-input" value={data.currency} onChange={(e) => setData('currency', e.target.value)} />
                        </div>
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Capacity</label>
                            <input type="number" className="tfe-input" value={data.capacity} onChange={(e) => setData('capacity', e.target.value)} placeholder="Unlimited" />
                        </div>
                    </div>
                ) },

                { id: 'schedule', label: 'Schedule', icon: 'fas fa-calendar-day', content: (
                    <div className="tfe-form-grid tfe-form-grid--2">
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Starts</label>
                            <input type="datetime-local" className="tfe-input" value={data.starts_at} onChange={(e) => setData('starts_at', e.target.value)} />
                            {errors.starts_at && <div className="tfe-form-error">{errors.starts_at}</div>}
                        </div>
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Ends</label>
                            <input type="datetime-local" className="tfe-input" value={data.ends_at} onChange={(e) => setData('ends_at', e.target.value)} />
                            {errors.ends_at && <div className="tfe-form-error">{errors.ends_at}</div>}
                        </div>
                        <div className="tfe-form-field tfe-form-field--wide">
                            <label className="tfe-form-label">Location</label>
                            <input type="text" className="tfe-input" value={data.location} onChange={(e) => setData('location', e.target.value)} placeholder="Kasarani, Nairobi" />
                            <div className="tfe-form-help">
                                Where it actually happens. Leave the dates blank for something that runs all season.
                            </div>
                        </div>
                    </div>
                ) },

                // Trip only exists for a packaged trip or a multi-night tour, so
                // the tab comes and goes with `type`. TfeModal re-resolves the
                // active tab when that happens rather than showing a blank pane.
                ...(showsNights(data.type) ? [{ id: 'trip', label: 'Trip', icon: 'fas fa-suitcase-rolling', content: (
                    <div className="tfe-form-grid tfe-form-grid--2">
                        <div className="tfe-form-field">
                            <label className="tfe-form-label">Nights</label>
                            <input type="number" className="tfe-input" value={data.nights} onChange={(e) => setData('nights', e.target.value)} />
                            {errors.nights && <div className="tfe-form-error">{errors.nights}</div>}
                        </div>
                        {showsTravel(data.type) && (
                            <>
                                <div className="tfe-form-field">
                                    <label className="tfe-form-label">Flight class</label>
                                    <select className="tfe-select" value={data.flight_class} onChange={(e) => setData('flight_class', e.target.value)}>
                                        <option value="economy">Economy</option>
                                        <option value="business">Business</option>
                                        <option value="first">First</option>
                                    </select>
                                </div>
                                <div className="tfe-form-field tfe-form-field--wide">
                                    <label className="tfe-form-label">Accommodation</label>
                                    <input type="text" className="tfe-input" value={data.accommodation_level} onChange={(e) => setData('accommodation_level', e.target.value)} placeholder="3-star, 5-star, boutique…" />
                                </div>
                            </>
                        )}
                    </div>
                ) }] : []),

                { id: 'media', label: 'Media', icon: 'fas fa-image', content: (
                    <ModalRow
                        title="Hero image"
                        desc="Shown on your hub and anywhere this listing is featured."
                        stacked
                    >
                        <ImageUpload
                            value={data.hero_image}
                            onFile={(file) => setData('hero_image_file', file)}
                            onClear={() => { setData('hero_image', ''); setData('hero_image_file', null); }}
                            gallery
                        />
                        {errors.hero_image_file && <div className="tfe-form-error">{errors.hero_image_file}</div>}
                    </ModalRow>
                ) },
            ]}
            footer={(
                <>
                    <span className="tfe-modal__foot-note">
                        Publish to go live now, or save hidden to keep it off your hub.
                    </span>
                    <button type="button" className="tfe-btn" disabled={processing} onClick={(e) => save(e, false)}>
                        Save hidden
                    </button>
                    <button type="button" className="tfe-btn tfe-btn--filled" disabled={processing} onClick={(e) => save(e, true)}>
                        {isEdit ? 'Save & publish' : 'Publish listing'}
                    </button>
                </>
            )}
        />
    );
}
