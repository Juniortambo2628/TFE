import React, { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import CapacityBar from '@/Components/Common/CapacityBar';
import { FieldGrid } from '@/Components/Common/FormFields';
import useUrlSearch from '@/hooks/useUrlSearch';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { assetPath } from '@/lib/assets';
import { formatMoney, formatNumber } from '@/lib/utils';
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

const TYPES = [
    { value: 'package', label: 'Package (a whole trip)', short: 'Package' },
    { value: 'offer', label: 'Offer (one product)', short: 'Offer' },
    { value: 'event', label: 'Event', short: 'Event' },
    { value: 'tour', label: 'Tour', short: 'Tour' },
    { value: 'program', label: 'Program (schools and communities)', short: 'Program' },
];
const typeLabel = (type) => TYPES.find((t) => t.value === type)?.short || type;
const details = (l) => [
    typeLabel(l.type),
    showsNights(l.type) && l.nights && `${l.nights} nights`,
    l.tournament_name,
].filter(Boolean).join(' · ');

const STATES = {
    all: () => true,
    published: (l) => l.is_active,
    hidden: (l) => !l.is_active,
    sold_out: (l) => l.is_sold_out,
};

export default function Listings({ listings = [], tournaments = [], partner_type }) {
    const [editing, setEditing] = useState(null); // null | 'new' | listing.id
    const [state, setState] = useState('all');
    const [search, setSearch] = useUrlSearch();
    const [deleting, setDeleting] = useState(null); // the listing being asked about
    const [busy, setBusy] = useState(false);

    const destroy = () => router.delete(route('partner.listings.destroy', deleting.id), {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setBusy(true),
        onFinish: () => { setBusy(false); setDeleting(null); },
    });
    const toggle = (l) => router.post(route('partner.listings.toggle', l.id), {}, { preserveScroll: true, preserveState: true });

    const q = search.trim().toLowerCase();
    const rows = listings.filter((l) => STATES[state](l) && (!q || `${l.name} ${l.tournament_name}`.toLowerCase().includes(q)));
    const count = (id) => listings.filter(STATES[id]).length;

    return (
        <PartnerLayout title="Publish">
            <RecordsPage
                hero={{ title: 'Publish', subtitle: 'What you offer fans. It goes live as soon as you publish it.', breadcrumbs: [{ label: 'Publish' }] }}
                label="Your listings"
                figures={[
                    { label: 'Listings', value: formatNumber(listings.length) },
                    { label: 'Published', value: formatNumber(count('published')) },
                    { label: 'Sold out', value: formatNumber(count('sold_out')) },
                ]}
                panel={{
                    id: 'listings',
                    title: 'Your listings',
                    icon: 'fa-tags',
                    subtitle: `${rows.length} shown`,
                    items: [
                        { id: 'all', label: 'All listings', icon: 'fa-tags', count: listings.length },
                        { id: 'published', label: 'Published', icon: 'fa-circle-check', group: 'Status', count: count('published') },
                        { id: 'hidden', label: 'Hidden', icon: 'fa-eye-slash', group: 'Status', count: count('hidden') },
                        { id: 'sold_out', label: 'Sold out', icon: 'fa-ban', group: 'Status', count: count('sold_out') },
                    ],
                    activeId: state,
                    onChange: setState,
                }}
                search={{ value: search, onChange: setSearch, placeholder: 'Search listings' }}
                actions={[{ id: 'new', label: 'New listing', icon: 'fa-plus', variant: 'primary', onClick: () => setEditing('new') }]}
                rows={rows}
                columns={[
                    { id: 'name', label: 'Listing', primary: true, render: (l) => <NameCell name={l.name} sub={details(l)} image={l.hero_image ? assetPath(l.hero_image) : undefined} icon="fa-tags" /> },
                    { id: 'price', label: 'Price', width: '8rem', align: 'right', render: (l) => formatMoney(l.base_price, l.currency) },
                    { id: 'capacity', label: 'Sold', width: '12rem', render: (l) => (l.capacity ? <CapacityBar sold={l.sold_count} capacity={l.capacity} pct={l.availability_pct} /> : 'No limit') },
                    { id: 'state', label: 'Status', width: '8rem', phone: true, render: (l) => <Pill tone={l.is_active ? 'approved' : 'pending'}>{l.is_active ? 'Published' : 'Hidden'}</Pill> },
                    { id: 'updated', label: 'Changed', width: '8.5rem', render: (l) => l.updated_at },
                ]}
                record={(l) => ({
                    label: l.name,
                    actions: [
                        { id: 'edit', label: 'Edit', icon: 'fa-pen', variant: 'primary', onClick: () => setEditing(l.id) },
                        { id: 'toggle', label: l.is_active ? 'Hide' : 'Publish', icon: l.is_active ? 'fa-eye-slash' : 'fa-eye', onClick: () => toggle(l) },
                        { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => setDeleting(l) },
                    ],
                })}
                card={(l) => ({
                    title: l.name,
                    eyebrow: details(l),
                    desc: l.description,
                    accent: '#d97706',
                    cover: l.hero_image ? assetPath(l.hero_image) : undefined,
                    status: l.is_active ? 'Published' : 'Hidden',
                    meta: [{ label: 'Price', value: formatMoney(l.base_price, l.currency) }],
                })}
                empty={{ icon: 'fa-box-open', title: listings.length ? 'Nothing matches' : 'No listings yet', body: listings.length ? 'Pick “All listings”, or clear the search.' : 'Add your first one from the toolbar.' }}
            >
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
                    description="It comes off your page for good. To take it down for now, use Hide instead."
                    confirmText="Delete"
                    variant="destructive"
                    onConfirm={destroy}
                    isLoading={busy}
                />
            </RecordsPage>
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
    const { data, setData, processing } = form;
    const tab = (id, label, icon, fields) => ({ id, label, icon, content: <FieldGrid form={form} fields={fields} prefix="listing" /> });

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
                tab('details', 'Details', 'fas fa-circle-info', [
                    { name: 'tournament_id', label: 'Tournament', type: 'select', options: tournaments.map((t) => ({ value: t.id, label: t.short_name || t.name })) },
                    {
                        name: 'type',
                        label: 'Type',
                        type: 'select',
                        options: TYPES,
                        help: showsTravel(data.type) ? 'Flights, a stay and nights.' : showsNights(data.type) ? 'More than one day: set the nights.' : 'One price: a fare, financing, a promotion.',
                    },
                    { name: 'name', label: 'Name', required: true, wide: true },
                    { name: 'description', label: 'Description', type: 'textarea', rows: 5, wide: true },
                ]),
                tab('pricing', 'Pricing', 'fas fa-tag', [
                    { name: 'base_price', label: 'Price', type: 'number', min: 0, step: '0.01' },
                    { name: 'currency', label: 'Currency', maxLength: 3 },
                    { name: 'capacity', label: 'Places', type: 'number', min: 0, placeholder: 'No limit' },
                ]),
                tab('schedule', 'Schedule', 'fas fa-calendar-day', [
                    { name: 'starts_at', label: 'Starts', type: 'datetime-local' },
                    { name: 'ends_at', label: 'Ends', type: 'datetime-local' },
                    { name: 'location', label: 'Place', placeholder: 'Kasarani, Nairobi', wide: true, help: 'Leave the dates empty for something that runs all season.' },
                ]),
                // Only for a trip with nights, so it comes and goes with the
                // type. TfeModal picks another tab when the open one goes.
                showsNights(data.type) && tab('trip', 'Trip', 'fas fa-suitcase-rolling', [
                    { name: 'nights', label: 'Nights', type: 'number', min: 1 },
                    showsTravel(data.type) && {
                        name: 'flight_class',
                        label: 'Flight class',
                        type: 'select',
                        options: [{ value: 'economy', label: 'Economy' }, { value: 'business', label: 'Business' }, { value: 'first', label: 'First' }],
                    },
                    showsTravel(data.type) && { name: 'accommodation_level', label: 'Stay', placeholder: '3-star, 5-star, boutique…', wide: true },
                ]),
                tab('media', 'Picture', 'fas fa-image', [{
                    name: 'hero_image_file',
                    label: 'Picture',
                    type: 'image',
                    wide: true,
                    current: data.hero_image,
                    gallery: true,
                    help: 'On your page and wherever this listing is shown.',
                    onClear: () => setData((d) => ({ ...d, hero_image: '', hero_image_file: null })),
                }]),
            ].filter(Boolean)}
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
