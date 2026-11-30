import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { toast } from 'sonner';

import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import SplitEditorLayout from '@/Components/Common/SplitEditorLayout';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import { formatKickoff, formatMoney } from '@/lib/utils';

import '../../../css/tickets.css';

/**
 * Partner → Pricing: seat prices for one match, as a grid of stands × tiers.
 *
 * Each tier has a BASE price. A stand price, where set, replaces it for every
 * block of that stand in that tier; left blank, the stand follows the base.
 * Saved prices apply to sales from then on; a seat already sold keeps the
 * price on its receipt. The preview is the fan's own map: hover a block to
 * read what a fan will pay there.
 */
export default function Pricing({ auth, fixtures = [], selectedId = null, grid = null, stands = [], bowl = null }) {
    const fixture = fixtures.find((f) => f.id === selectedId) || null;

    const pickFixture = (id) => router.get(
        route('partner.pricing.index'),
        { ticket: id },
        { preserveScroll: true, preserveState: false },
    );

    return (
        <PartnerLayout user={auth.user}>
            <Head title="Seat pricing" />
            <DashboardHero
                role="partner"
                title="Seat pricing"
                subtitle="A base price per tier, and a different price for any stand that should cost more or less."
                breadcrumbs={[
                    { label: 'Dashboard', href: route('partner.dashboard') },
                    { label: 'Tickets', href: route('partner.tickets.index') },
                    { label: 'Pricing' },
                ]}
            />

            {fixtures.length === 0 ? (
                <div className="tfe-empty">
                    <div className="tfe-empty__icon"><i className="fas fa-tags" aria-hidden="true" /></div>
                    <h3 className="tfe-empty__title">No matches yet</h3>
                    <p className="tfe-empty__body">Prices belong to a match. Once you have a match on sale, its prices are set here.</p>
                </div>
            ) : (
                <SplitEditorLayout
                    previewTitle="What fans see"
                    preview={bowl && (
                        <StadiumBowl
                            bowls={bowl}
                            height={320}
                            note="Hover a block to read its price. The map shows saved prices."
                        />
                    )}
                >
                    <div className="tfe-editor-stack">
                        <div className="tfe-slab">
                            <div className="tfe-slab__body">
                                <label className="tfe-form-label" htmlFor="pricing-fixture">Match</label>
                                <select
                                    id="pricing-fixture"
                                    className="tfe-select"
                                    value={selectedId ?? ''}
                                    onChange={(e) => pickFixture(Number(e.target.value))}
                                >
                                    {fixtures.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.label} · {formatKickoff(f.kickoff_at)}
                                        </option>
                                    ))}
                                </select>
                                {fixture && <p className="tfe-form-help">{fixture.venue_name}</p>}
                            </div>
                        </div>

                        {/* Keyed on the match: useForm reads its initial values
                            on first mount only (CLAUDE.md). */}
                        {grid && <PricingForm key={selectedId} ticketId={selectedId} grid={grid} stands={stands} />}
                    </div>
                </SplitEditorLayout>
            )}
        </PartnerLayout>
    );
}

/** The form's shape from the server grid: base + per-stand override, as strings for the inputs. */
function initialValues(grid) {
    return {
        tiers: Object.fromEntries(grid.tiers.map((t) => [t.key, {
            base: String(t.base),
            stands: Object.fromEntries(Object.entries(t.stands).map(([k, v]) => [k, v.price === null ? '' : String(v.price)])),
        }])),
    };
}

function PricingForm({ ticketId, grid, stands }) {
    const { data, setData, put, processing, errors, isDirty } = useForm(initialValues(grid));
    const currency = grid.currency;

    const setBase = (tierKey, value) => setData('tiers', {
        ...data.tiers,
        [tierKey]: { ...data.tiers[tierKey], base: value },
    });

    const setStand = (tierKey, standKey, value) => setData('tiers', {
        ...data.tiers,
        [tierKey]: { ...data.tiers[tierKey], stands: { ...data.tiers[tierKey].stands, [standKey]: value } },
    });

    const save = (e) => {
        e.preventDefault();
        put(route('partner.pricing.update', ticketId), {
            preserveScroll: true,
            onSuccess: (page) => page.props.flash?.success && toast.success(page.props.flash.success),
            onError: () => toast.error('Some prices need fixing before they can be saved.'),
        });
    };

    const firstError = errors.tiers || Object.values(errors)[0];

    return (
        <form id="pricing-form" onSubmit={save} className="tfe-slab">
            <div className="tfe-slab__header">
                <div>
                    <h2 className="tfe-slab__title">Prices per seat ({currency})</h2>
                    <p className="tfe-slab__title-sub">
                        Leave a stand blank to charge the tier&apos;s base price there.
                    </p>
                </div>
            </div>

            <div className="tfe-slab__body tfe-slab__body--flush">
                <div className="table-responsive" tabIndex={0} role="region" aria-label="Prices per stand and tier">
                    <table className="tfe-table tfe-table--compact pricing-table">
                        <thead>
                            <tr>
                                <th scope="col">Stand</th>
                                {grid.tiers.map((t) => <th key={t.key} scope="col">{t.name}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="pricing-table__base">
                                <th scope="row">Base price</th>
                                {grid.tiers.map((t) => (
                                    <td key={t.key}>
                                        <input
                                            type="number"
                                            min="1"
                                            step="0.01"
                                            required
                                            className="tfe-input tfe-input--sm"
                                            aria-label={`${t.name} base price`}
                                            value={data.tiers[t.key].base}
                                            onChange={(e) => setBase(t.key, e.target.value)}
                                        />
                                    </td>
                                ))}
                            </tr>
                            {stands.map((stand) => (
                                <tr key={stand.key}>
                                    <th scope="row">{stand.name}</th>
                                    {grid.tiers.map((t) => {
                                        const value = data.tiers[t.key].stands[stand.key];
                                        const base = Number(data.tiers[t.key].base);
                                        const diff = value !== '' && base > 0 ? Math.round(((Number(value) - base) / base) * 100) : null;
                                        const info = t.stands[stand.key];
                                        const error = errors[`tiers.${t.key}.stands.${stand.key}`];

                                        return (
                                            <td key={t.key}>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    step="0.01"
                                                    className="tfe-input tfe-input--sm"
                                                    aria-label={`${t.name}, ${stand.name} price`}
                                                    placeholder={data.tiers[t.key].base || ''}
                                                    value={value}
                                                    onChange={(e) => setStand(t.key, stand.key, e.target.value)}
                                                />
                                                <div className="pricing-table__meta">
                                                    {diff !== null && diff !== 0 && (
                                                        <span className={diff > 0 ? 'is-up' : 'is-down'}>
                                                            {diff > 0 ? '+' : ''}{diff}%
                                                        </span>
                                                    )}
                                                    <span>{info.sold}/{info.seats} sold</span>
                                                </div>
                                                {error && <div className="tfe-form-error">{error}</div>}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="tfe-form-actions tfe-form-actions--sticky">
                <span className="tfe-form-actions__note">
                    {firstError || (isDirty
                        ? 'Unsaved changes. New prices apply to sales from now on.'
                        : `Cheapest seat now: ${formatMoney(Math.min(...grid.tiers.map((t) => t.from)), currency)}`)}
                </span>
                <button type="submit" className="tfe-btn tfe-btn--filled" disabled={processing || !isDirty}>
                    Save prices
                </button>
            </div>
        </form>
    );
}
