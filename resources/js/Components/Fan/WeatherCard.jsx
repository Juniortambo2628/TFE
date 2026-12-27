import React from 'react';
import { EmptyRecords } from '@/Components/Common/RecordsPage';
import { DashboardSection, RecordList } from '@/Components/Common/DashboardBlocks';
import { formatDay } from '@/lib/utils';

const SKY = {
    Clear: 'fa-sun', 'Partly cloudy': 'fa-cloud-sun', Fog: 'fa-smog', Drizzle: 'fa-cloud-rain',
    Rain: 'fa-cloud-showers-heavy', Snow: 'fa-snowflake', Thunderstorm: 'fa-bolt',
};
const PACK = {
    sun: 'fa-sun', jacket: 'fa-mitten', layers: 'fa-layer-group', umbrella: 'fa-umbrella',
    sunscreen: 'fa-pump-soap', wind: 'fa-wind', shoes: 'fa-shoe-prints', passport: 'fa-passport',
};

/**
 * The weather at the first host city and what to pack (WeatherService's
 * shape). `weather` is a deferred prop: undefined until it lands.
 */
export default function WeatherCard({ weather, tournamentName }) {
    if (weather === undefined) return <p className="dash-note" role="status">Loading the forecast…</p>;
    if (!weather?.available) {
        return <EmptyRecords icon="fa-cloud-sun" title="No forecast yet" body="It shows closer to the tournament, for its first host city." />;
    }
    return (
        <div className="dash-blocks">
            <DashboardSection title={[weather.city, weather.country].filter(Boolean).join(', ')} note="Open-Meteo, updated every 3 hours">
                <ul className="dash-weather" tabIndex={0} aria-label="Forecast by day">
                    {(weather.days || []).slice(0, 7).map((d) => (
                        <li key={d.date}>
                            <span>{formatDay(d.date, { weekday: 'short', month: undefined, year: undefined })}</span>
                            <i className={`fas ${SKY[d.summary] || 'fa-cloud-sun'}`} title={d.summary} aria-hidden="true" />
                            <strong>{Math.round(d.temp_max)}° / {Math.round(d.temp_min)}°</strong>
                            <span>{d.precip_pct != null ? `${d.precip_pct}% rain` : d.summary}</span>
                        </li>
                    ))}
                </ul>
            </DashboardSection>
            {weather.packing?.length > 0 && (
                <DashboardSection title={`What to pack for ${tournamentName || 'this trip'}`}>
                    <RecordList rows={weather.packing.map((p) => ({ id: p.label, icon: PACK[p.icon] || 'fa-check', title: p.label, text: p.reason }))} />
                </DashboardSection>
            )}
        </div>
    );
}
