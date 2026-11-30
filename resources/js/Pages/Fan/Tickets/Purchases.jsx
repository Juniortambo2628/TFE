import React from 'react';
import { Head, Link } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import { formatMoney, formatKickoff, statusLabel } from '@/lib/utils';
import { METHOD_LABELS } from '@/lib/ticketOrder';
import '../../../../css/fan/fan-pages.css';
import '../../../../css/tickets.css';

const KICK = (s) => formatKickoff(s);

const PILL = {
    pending_payment: 'tfe-pill--pending',
    confirmed: 'tfe-pill--approved',
    refund_due: 'tfe-pill--info',
};

export default function TicketsPurchases({ auth, purchases = [] }) {
    return (
        <FanLayout user={auth.user}>
            <Head title="My tickets" />
            <DashboardHero
                role="fan"
                title="My tickets"
                subtitle="Your e-Tickets and matchday receipts."
                breadcrumbs={[
                    { label: 'Home', href: route('fan.dashboard') },
                    { label: 'Tickets', href: route('fan.tickets.index') },
                    { label: 'My tickets' },
                ]}
            />

            {purchases.length === 0 ? (
                <div className="tfe-empty">
                    <div className="tfe-empty__icon"><i className="fas fa-receipt"></i></div>
                    <h3 className="tfe-empty__title">No tickets yet</h3>
                    <p className="tfe-empty__body">Browse matchday tickets and secure your seat — verified and delivered instantly.</p>
                    <Link href={route('fan.tickets.index')} className="tfe-btn tfe-btn--filled tfe-empty__action">
                        <i className="fas fa-ticket-alt"></i> Browse tickets
                    </Link>
                </div>
            ) : (
                <div className="ticket-wallet">
                    {purchases.map((p) => (
                        <article key={p.id} className="ticket-stub">
                            <div className="ticket-stub__band">
                                <span className={`tfe-pill ${PILL[p.status] || ''}`}>{statusLabel(p.status)}</span>
                                <span className="ticket-stub__ref">Ref {p.reference}</span>
                            </div>
                            <div className="ticket-stub__body">
                                <div className="ticket-stub__match">
                                    {p.ticket?.home_team} <span>vs</span> {p.ticket?.away_team}
                                </div>
                                <div className="ticket-stub__meta">
                                    <div><i className="fas fa-clock"></i> {KICK(p.ticket?.kickoff_at)}</div>
                                    <div><i className="fas fa-map-marker-alt"></i> {p.ticket?.venue_name}, {p.ticket?.venue_city}</div>
                                    {/* Snapshot taken at purchase, so it still
                                        reads correctly if the tier is later
                                        removed. Absent on pre-tier purchases. */}
                                    {p.tier_name && !p.box_name && (
                                        <div>
                                            <i className="fas fa-chair"></i> {p.tier_name} tier
                                            {p.block_code && <> · Block {p.block_code}{p.block_stand && `, ${p.block_stand}`}</>}
                                        </div>
                                    )}
                                    {p.box_name && (
                                        <div><i className="fas fa-glass-cheers"></i> {p.box_name} · {p.quantity} seats, the whole box</div>
                                    )}
                                    {p.seat_label && (
                                        <div><i className="fas fa-couch"></i> {p.seat_label}</div>
                                    )}
                                </div>
                            </div>
                            <div className="ticket-stub__foot">
                                <div>
                                    <span className="ticket-stub__label">Quantity</span>
                                    <strong>{p.quantity}</strong>
                                </div>
                                <div>
                                    <span className="ticket-stub__label">Total</span>
                                    <strong>{formatMoney(p.total, p.currency)}</strong>
                                </div>
                                <div>
                                    <span className="ticket-stub__label">{p.status === 'pending_payment' ? 'Paying with' : 'Paid with'}</span>
                                    <strong>{METHOD_LABELS[p.paid_with] || METHOD_LABELS.card}</strong>
                                </div>
                            </div>
                            <div className="ticket-stub__actions">
                                {p.status === 'pending_payment' ? (
                                    <Link href={route('fan.tickets.orders.show', p.id)} className="tfe-btn tfe-btn--filled tfe-btn--sm">
                                        <i className="fas fa-lock" aria-hidden="true" /> Pay now
                                    </Link>
                                ) : (
                                    <Link href={route('fan.tickets.orders.show', p.id)} className="tfe-btn tfe-btn--sm">
                                        View order
                                    </Link>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </FanLayout>
    );
}
