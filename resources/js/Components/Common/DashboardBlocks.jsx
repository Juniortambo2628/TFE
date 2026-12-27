import React from 'react';
import { Link } from '@inertiajs/react';
import '../../../css/dashboard-blocks.css';

/** The pieces a dashboard's one card is made of (Components/Common/DashboardPage), as on Najenga. */

/** One part of the card, under its heading, with the way to the whole list. */
export function DashboardSection({ title, note, href, actionLabel, children }) {
    return (
        <section className="dash-block">
            <div className="dash-block__head">
                <h3 className="dash-block__title">{title}</h3>
                {note && <span className="dash-block__note">{note}</span>}
                {href && <Link href={href} className="dash-block__link">{actionLabel}</Link>}
            </div>
            {children}
        </section>
    );
}

/** Tiles to the pages a person opens most: [{ href, icon, label, description, id? }]. */
export function QuickActionTiles({ actions }) {
    return (
        <div className="dash-tiles">
            {actions.map((a) => (
                <Link key={a.href} id={a.id} href={a.href} className="dash-tile">
                    <span className="dash-tile__icon"><i className={`fas ${a.icon}`} aria-hidden="true" /></span>
                    <span className="dash-tile__label">{a.label}</span>
                    <span className="dash-tile__text">{a.description}</span>
                </Link>
            ))}
        </div>
    );
}

/** A short list: [{ id, href?, icon, title, text, end }]. */
export function RecordList({ rows, empty, emptyIcon = 'fa-inbox' }) {
    if (!rows.length) {
        return (
            <div className="tfe-empty tfe-empty--inline">
                <div className="tfe-empty__icon"><i className={`fas ${emptyIcon}`} aria-hidden="true" /></div>
                <div className="tfe-empty__body">{empty}</div>
            </div>
        );
    }
    return (
        <ul className="dash-records">
            {rows.map((row) => {
                const inner = (
                    <>
                        <span className="dash-record__icon"><i className={`fas ${row.icon}`} aria-hidden="true" /></span>
                        <span className="dash-record__main">
                            <span className="dash-record__title">{row.title}</span>
                            {row.text && <span className="dash-record__text">{row.text}</span>}
                        </span>
                        {row.end && <span className="dash-record__end">{row.end}</span>}
                    </>
                );
                return (
                    <li key={row.id}>
                        {row.href
                            ? <Link href={row.href} className="dash-record">{inner}</Link>
                            : <div className="dash-record">{inner}</div>}
                    </li>
                );
            })}
        </ul>
    );
}

/** Facts about one record: [[label, value], …]; an empty value is left out. */
export function FactList({ facts }) {
    return (
        <dl className="dash-facts">
            {facts.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => (
                <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/** How far along something is, 0–100: a bar with its words above it. */
export function Meter({ label, value, percent }) {
    const pct = Math.max(0, Math.min(100, Math.round(percent) || 0));
    return (
        <div className="dash-meter">
            <div className="dash-meter__words">
                <span>{label}</span>
                <span>{value ?? `${pct}%`}</span>
            </div>
            <div className="dash-meter__track" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}
