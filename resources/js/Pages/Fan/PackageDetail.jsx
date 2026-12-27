import React from 'react';
import FanLayout from '@/Layouts/FanLayout';
import CapacityBar from '@/Components/Common/CapacityBar';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList, RecordList } from '@/Components/Common/DashboardBlocks';
import PoweredByBadge from '@/Components/Common/PoweredByBadge';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import ItineraryMap from '@/Components/Fan/ItineraryMap';
import { formatDay, formatMoney, statusLabel } from '@/lib/utils';

/** One ready-made package. "Use this package" opens the calculator with it filled in. */
export default function PackageDetail({ package: pkg, tournamentSummary, includedMatches = [], venueBowls = [] }) {
    if (!pkg) return null;
    const currency = pkg.currency || tournamentSummary?.pricing?.currency || 'USD';
    const place = [tournamentSummary?.short_name || tournamentSummary?.name, ...(tournamentSummary?.hosts || [])].filter(Boolean).join(' · ');

    return (
        <FanLayout title={pkg.name}>
            <DashboardPage
                hero={{ title: pkg.name, subtitle: place, breadcrumbs: [{ label: 'Budget calculator', href: route('fan.budget-calculator', {}, false) }, { label: pkg.name }] }}
                toolbar={{ actions: [
                    { id: 'back', label: 'All packages', icon: 'fa-layer-group', href: route('fan.budget-calculator', {}, false) },
                    { id: 'use', label: pkg.is_sold_out ? 'Sold out' : 'Use this package', icon: pkg.is_sold_out ? 'fa-ban' : 'fa-arrow-right', variant: 'primary', disabled: pkg.is_sold_out, href: route('fan.budget-calculator', { package: pkg.id }, false) },
                ] }}
                sectionsTitle="Package"
                panel={{
                    contentLabel: 'Price',
                    contentIcon: 'fa-tag',
                    content: (
                        <div className="dash-price">
                            <strong>{formatMoney(pkg.base_price, currency)}</strong>
                            <span>per person</span>
                            <CapacityBar sold={pkg.sold_count} capacity={pkg.capacity} pct={pkg.availability_pct} size="md" seatsLeftLabel />
                            {pkg.publisher && <PoweredByBadge publisher={pkg.publisher} variant="chip" />}
                            <p className="dash-note">It fills in the calculator, where you can still change nights, matches or the hotel before you save.</p>
                        </div>
                    ),
                }}
                sections={[
                    {
                        id: 'about',
                        label: 'About',
                        icon: 'fa-gift',
                        render: () => (
                            <>
                                <p className="dash-text">{pkg.description || 'A tournament trip put together for you.'}</p>
                                <FactList facts={[
                                    ['Nights', pkg.nights],
                                    ['Flight', pkg.flight_class && statusLabel(pkg.flight_class)],
                                    ['Stay', pkg.accommodation_level && statusLabel(pkg.accommodation_level)],
                                    ['Matches', includedMatches.length || null],
                                ]} />
                            </>
                        ),
                    },
                    includedMatches.length > 0 && {
                        id: 'matches',
                        label: 'Matches',
                        icon: 'fa-futbol',
                        count: includedMatches.length,
                        render: () => (
                            <RecordList rows={includedMatches.map((m) => ({
                                id: m.id,
                                icon: 'fa-futbol',
                                title: `${m.homeTeam} vs ${m.awayTeam}`,
                                text: [m.date && formatDay(m.date), m.time, m.venue || 'Venue to be confirmed'].filter(Boolean).join(' · '),
                                end: m.stage,
                            }))} />
                        ),
                    },
                    venueBowls.length > 0 && {
                        id: 'seats',
                        label: 'Seat map',
                        icon: 'fa-chair',
                        render: () => (
                            <StadiumBowl
                                bowls={venueBowls}
                                height={400}
                                note="Seats shown are the ground's own, not this package's share. Your seats are confirmed when you book."
                            />
                        ),
                    },
                    {
                        id: 'map',
                        label: 'Where you go',
                        icon: 'fa-map-marked-alt',
                        render: () => <ItineraryMap venues={tournamentSummary?.venues || []} selectedMatches={includedMatches} height={380} />,
                    },
                ].filter(Boolean)}
            />
        </FanLayout>
    );
}
