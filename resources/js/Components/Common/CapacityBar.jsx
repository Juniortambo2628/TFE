import React from 'react';
import { formatNumber } from '@/lib/utils';

/**
 * CapacityBar — the "N of M booked · pct%" progress bar used across
 * packages surfaces (Admin/Packages, PackagePicker, PackageDetail).
 *
 * Colour thresholds are defined once here — green under 50%, warning
 * 50–79%, danger 80%+, all sitting on top of the same 6px track.
 *
 * Props:
 *   sold         number   — units booked so far
 *   capacity     number   — total capacity (renders nothing if falsy)
 *   pct          number?  — pre-computed percentage; derived if omitted
 *   seatsLeftLabel bool?  — render a "N seats left" hint below the bar
 *   size         'sm'|'md'
 *   thresholds   { warn, danger } — override defaults (50, 80)
 *   className    string?
 */
export default function CapacityBar({
    sold = 0,
    capacity,
    pct,
    seatsLeftLabel = false,
    size = 'sm',
    thresholds = { warn: 50, danger: 80 },
    className = '',
}) {
    if (!capacity || capacity <= 0) return null;

    const value = pct != null
        ? pct
        : Math.max(0, Math.min(100, Math.round((sold / capacity) * 100)));
    const isSoldOut = sold >= capacity;
    const tone = value >= thresholds.danger ? 'danger' : value >= thresholds.warn ? 'warning' : 'success';
    const trackHeight = size === 'md' ? 6 : 4;

    // Bootstrap classes map cleanly to the three tones.
    const barClass = { danger: 'bg-danger', warning: 'bg-warning', success: 'bg-success' }[tone];
    // Own tones, not Bootstrap's text-success/-danger: those dark greens and
    // reds measure under 4.5:1 on the dark cards (axe, Nov 2026).
    const textClass = `tfe-capacity-tone tfe-capacity-tone--${tone}`;

    return (
        <div className={className}>
            <div className="d-flex justify-content-between gap-2 whitespace-normal text-white-50 small mb-1">
                <span>{formatNumber(sold)} of {formatNumber(capacity)} booked</span>
                <span className={textClass}>{value}%</span>
            </div>
            {/* Not Bootstrap's .progress: dashboards load its utilities only, and the bar drew nothing. */}
            <div className="overflow-hidden rounded-pill" style={{ height: trackHeight, background: 'rgba(255,255,255,0.08)' }}>
                <div className={`h-100 rounded-pill ${barClass}`} style={{ width: `${value}%` }} />
            </div>
            {seatsLeftLabel && (
                isSoldOut ? (
                    <div className="tfe-capacity-tone tfe-capacity-tone--danger small mt-1">Sold out</div>
                ) : (
                    <div className={`small mt-1 ${value >= thresholds.danger ? 'tfe-capacity-tone tfe-capacity-tone--danger' : 'text-white-50'}`}>
                        {formatNumber((capacity - sold))} {capacity - sold === 1 ? 'seat' : 'seats'} left
                    </div>
                )
            )}
        </div>
    );
}
