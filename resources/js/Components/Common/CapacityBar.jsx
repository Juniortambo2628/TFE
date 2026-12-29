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

    const barClass = { danger: 'tfe-capacity-fill--danger', warning: 'tfe-capacity-fill--warning', success: 'tfe-capacity-fill--success' }[tone];
    // Words are lighter than the fill, or they measure under 4.5:1 on the dark cards.
    const textClass = `tfe-capacity-tone tfe-capacity-tone--${tone}`;

    return (
        <div className={className}>
            <div className="flex justify-between gap-2 whitespace-normal tfe-muted mb-1">
                <span>{formatNumber(sold)} of {formatNumber(capacity)} booked</span>
                <span className={textClass}>{value}%</span>
            </div>
            <div className="overflow-hidden rounded-full" style={{ height: trackHeight, background: 'rgba(255,255,255,0.08)' }}>
                <div className={`h-full rounded-full ${barClass}`} style={{ width: `${value}%` }} />
            </div>
            {seatsLeftLabel && (
                isSoldOut ? (
                    <div className="tfe-capacity-tone tfe-capacity-tone--danger mt-1">Sold out</div>
                ) : (
                    <div className={`mt-1 ${value >= thresholds.danger ? 'tfe-capacity-tone tfe-capacity-tone--danger' : 'tfe-muted'}`}>
                        {formatNumber((capacity - sold))} {capacity - sold === 1 ? 'seat' : 'seats'} left
                    </div>
                )
            )}
        </div>
    );
}
