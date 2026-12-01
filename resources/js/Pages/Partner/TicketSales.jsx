import React from 'react';
import { Head } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import { formatMoney, formatDateTime, statusLabel } from '@/lib/utils';
import { METHOD_LABELS } from '@/lib/ticketOrder';
import '../../../css/tickets.css';

// An order's status as the partner reads it. Held orders and refunds are on
// the list beside paid ones (Nov 2026), so the pill has to tell them apart:
// every row used to be green.
const PILL = {
    confirmed: 'tfe-pill--approved',
    pending_payment: 'tfe-pill--pending',
    refund_due: 'tfe-pill--info',
};

const STATUS_TEXT = {
    pending_payment: 'Awaiting payment',
};

/**
 * Partner → Tickets → Sales. A table on desktop, one card per order on a
 * phone (`.sales-table` in tickets.css): the same rows, so find-on-page and
 * the empty state work the same at every width.
 */
export default function TicketSales({ auth, sales = [] }) {
    return (
        <PartnerLayout user={auth.user}>
            <Head title="Ticket sales" />
            <DashboardHero
                role="partner"
                title="Ticket sales"
                subtitle="Orders for your matches: paid, awaiting payment and refunds due."
                breadcrumbs={[
                    { label: 'Dashboard', href: route('partner.dashboard') },
                    { label: 'Tickets', href: route('partner.tickets.index') },
                    { label: 'Sales' },
                ]}
            />

            <div className="tfe-slab">
                <div className="tfe-slab__body tfe-slab__body--flush">
                    {sales.length === 0 ? (
                        <div className="tfe-empty tfe-empty--inline">
                            <div className="tfe-empty__icon"><i className="fas fa-cash-register" aria-hidden="true"></i></div>
                            <h3 className="tfe-empty__title">No orders yet</h3>
                            <p className="tfe-empty__body">Orders for your matches appear here as fans buy them.</p>
                        </div>
                    ) : (
                        <div className="table-responsive" tabIndex={0} role="region" aria-label="Ticket sales">
                            <table className="tfe-table tfe-table--compact sales-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Order</th>
                                        <th scope="col">Match</th>
                                        <th scope="col">Item</th>
                                        <th scope="col">Fan</th>
                                        <th scope="col" className="sales-table__num">Total</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sales.map((s) => (
                                        <tr key={s.id}>
                                            <td className="sales-table__order">
                                                <code>{s.reference}</code>
                                                <span className="sales-table__sub">{formatDateTime(s.created_at)}</span>
                                            </td>
                                            <td className="sales-table__match">
                                                <strong>{s.match || '—'}</strong>
                                                {s.venue && <span className="sales-table__sub">{s.venue}</span>}
                                            </td>
                                            <td className="sales-table__item">
                                                {s.item || '—'}
                                                <span className="sales-table__sub">{s.quantity} {s.quantity === 1 ? 'seat' : 'seats'}</span>
                                            </td>
                                            <td className="sales-table__fan">
                                                {s.user?.name || '—'}
                                                {s.user?.email && <span className="sales-table__sub">{s.user.email}</span>}
                                            </td>
                                            <td className="sales-table__total sales-table__num">
                                                <strong>{formatMoney(s.total, s.currency)}</strong>
                                                <span className="sales-table__sub">{METHOD_LABELS[s.paid_with] || METHOD_LABELS.card}</span>
                                            </td>
                                            <td className="sales-table__status">
                                                <span className={`tfe-pill ${PILL[s.status] || ''}`}>
                                                    {STATUS_TEXT[s.status] || statusLabel(s.status)}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </PartnerLayout>
    );
}
