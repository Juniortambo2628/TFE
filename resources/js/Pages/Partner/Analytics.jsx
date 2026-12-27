import React from 'react';
import { Link } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';

/** Measure: how this partner is doing. The server picks the figures for their kind of business. */
export default function Analytics({ tiles = [], has_listings: hasData, variant = 'travel' }) {
    const lead = tiles.slice(0, 3);
    return (
        <PartnerLayout title="Measure">
            <DashboardPage
                hero={{ title: 'Measure', subtitle: 'How your business on TFE is doing.', breadcrumbs: [{ label: 'Measure' }] }}
                summary={hasData && <Figures items={lead.map((t) => ({ label: t.label, value: t.value }))} />}
                card={{ title: 'Your figures', description: 'Counted from the start.' }}
            >
                {hasData ? (
                    <div className="dash-stats">
                        {tiles.map((t) => (
                            <div key={t.label} className="dash-stat">
                                <span className="dash-tile__icon"><i className={`fas ${t.icon}`} aria-hidden="true" /></span>
                                <strong>{t.value}</strong>
                                <span>{t.label}</span>
                                {t.sub && <small>{t.sub}</small>}
                            </div>
                        ))}
                    </div>
                ) : (
                    <EmptyRecords
                        icon="fa-chart-line"
                        title="No figures yet"
                        body={variant === 'finance' ? 'They appear with the first application sent to your desk.'
                            : variant === 'ticketing' ? 'They appear once you have a match on sale.'
                                : 'They appear once you have published a listing.'}
                    >
                        {variant === 'travel' && <Link href={route('partner.listings.index')} className="tfe-btn tfe-btn--filled">Publish a listing</Link>}
                    </EmptyRecords>
                )}
            </DashboardPage>
        </PartnerLayout>
    );
}
