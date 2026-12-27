import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { SaveBar } from '@/Components/Common/FormFields';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import { matchPanel } from '@/Components/Partner/matchPanel';
import { formatKickoff, formatMoney } from '@/lib/utils';

import '../../../css/tickets.css';

const VIEWS = [
    { value: 'prices', icon: 'fa-list', label: 'Prices' },
    { value: 'map', icon: 'fa-map', label: 'What fans see' },
];

/** The form's shape from the server grid: base + per-stand override, as strings for the inputs. */
function initialValues(grid) {
    return {
        tiers: Object.fromEntries(grid.tiers.map((t) => [t.key, {
            base: String(t.base),
            stands: Object.fromEntries(Object.entries(t.stands).map(([k, v]) => [k, v.price === null ? '' : String(v.price)])),
        }])),
    };
}

/**
 * Partner → Pricing: seat prices for one match, as a grid of stands × tiers.
 *
 * Each tier has a BASE price. A stand price, where set, replaces it for every
 * block of that stand in that tier; left blank, the stand follows the base.
 * Saved prices apply to sales from then on; a seat already sold keeps the
 * price on its receipt. The other view is the fan's own map: hover a block to
 * read what a fan will pay there. Picking another match loads the page anew,
 * so the form starts from that match's prices.
 */
export default function Pricing({ fixtures = [], selectedId = null, grid = null, stands = [], bowl = null }) {
    const [view, setView] = useState('prices');
    const fixture = fixtures.find((f) => f.id === selectedId);
    const { data, setData, put, processing, errors, isDirty } = useForm(initialValues(grid || { tiers: [] }));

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
        put(route('partner.pricing.update', selectedId), { preserveScroll: true, preserveState: true });
    };
    const firstError = errors.tiers || Object.values(errors)[0];

    return (
        <PartnerLayout title="Seat pricing">
            <DashboardPage
                hero={{ title: 'Seat pricing', subtitle: 'One price per tier, and another for any stand worth more or less.', breadcrumbs: [{ label: 'Pricing' }] }}
                summary={grid && <Figures items={[
                    { label: 'Cheapest seat', value: formatMoney(Math.min(...grid.tiers.map((t) => t.from)), grid.currency) },
                    { label: 'Tiers', value: grid.tiers.length },
                ]} />}
                panel={matchPanel({ routeName: 'partner.pricing.index', fixtures, selectedId })}
                toolbar={grid && { view: { modes: VIEWS, current: view, onChange: setView } }}
                card={{
                    title: fixture ? fixture.label : 'Seat pricing',
                    description: fixture && `${formatKickoff(fixture.kickoff_at)} · ${fixture.venue_name}. Leave a stand empty to charge the tier’s base price there.`,
                    flush: view === 'prices' && !!grid,
                    footer: grid && view === 'prices' && (
                        <SaveBar form="pricing-form" processing={processing} dirty={isDirty} label="Save prices" />
                    ),
                }}
            >
                {!grid && <EmptyRecords icon="fa-tags" title="No matches yet" body="Once you have a match on sale, its prices are set here." />}
                {grid && view === 'map' && (
                    <StadiumBowl bowls={bowl} height={420} note="Hover a block to read its price. The map shows saved prices." />
                )}
                {grid && view === 'prices' && (
                    <form id="pricing-form" onSubmit={save}>
                        {firstError && <p className="tfe-form-error dash-pad" role="alert">{firstError}</p>}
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
                    </form>
                )}
            </DashboardPage>
        </PartnerLayout>
    );
}
