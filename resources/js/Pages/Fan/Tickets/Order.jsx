import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage, usePoll } from '@inertiajs/react';

import FanLayout from '@/Layouts/FanLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import { formatKickoff, formatMoney, formatDateTime, statusLabel } from '@/lib/utils';
import { holdLeft, formatHoldLeft, METHOD_LABELS } from '@/lib/ticketOrder';

import '../../../../css/fan/fan-pages.css';
import '../../../../css/tickets.css';

const PILL = {
    pending_payment: 'tfe-pill--pending',
    confirmed: 'tfe-pill--approved',
    expired: 'tfe-pill--rejected',
    refund_due: 'tfe-pill--info',
};

/**
 * One ticket order (Nov 2026): pay for a held order, wait for an M-Pesa
 * prompt, or read the receipt once paid. The seats are held until
 * `expires_at`; the countdown is the client's, the release is the server's.
 */
export default function TicketOrder({ auth, order, checkout, mpesaAttempt = null, mpesaPhone = null }) {
    const { flash } = usePage().props;
    const pending = order.status === 'pending_payment';
    const promptLive = mpesaAttempt?.status === 'pending';

    return (
        <FanLayout user={auth.user}>
            <Head title={pending ? 'Pay for your tickets' : 'Your tickets'} />
            <DashboardHero
                role="fan"
                title={pending ? 'Pay for your tickets' : 'Your order'}
                subtitle={order.match ? `${order.match.home_team} vs ${order.match.away_team}` : `Reference ${order.reference}`}
                breadcrumbs={[
                    { label: 'Home', href: route('fan.dashboard') },
                    { label: 'Tickets', href: route('fan.tickets.index') },
                    { label: 'My tickets', href: route('fan.tickets.purchases') },
                    { label: order.reference },
                ]}
            />

            {flash?.success && (
                <div className="dash-flash-success" role="status">
                    <i className="fas fa-check-circle" aria-hidden="true" /> {flash.success}
                </div>
            )}
            {flash?.error && (
                <div className="dash-flash-error" role="alert">
                    <i className="fas fa-exclamation-circle" aria-hidden="true" /> {flash.error}
                </div>
            )}

            <div className="tfe-card-grid tfe-card-grid--2">
                <OrderSummary order={order} />

                {pending && (promptLive
                    ? <MpesaWaiting order={order} />
                    : <PayPanel order={order} checkout={checkout} mpesaAttempt={mpesaAttempt} mpesaPhone={mpesaPhone} />)}
                {order.status === 'confirmed' && <Confirmed order={order} />}
                {order.status === 'expired' && <Expired order={order} />}
                {order.status === 'refund_due' && <RefundDue order={order} />}
            </div>

            {promptLive && <MpesaWatcher />}
        </FanLayout>
    );
}

function OrderSummary({ order }) {
    const m = order.match;

    return (
        <section className="tfe-slab" aria-labelledby="order-summary-title">
            <div className="tfe-slab__header">
                <div>
                    <h2 className="tfe-slab__title" id="order-summary-title">Order {order.reference}</h2>
                    {m && <p className="tfe-slab__title-sub">{formatKickoff(m.kickoff_at)} · {m.venue_name}</p>}
                </div>
                <span className={`tfe-pill tfe-pill--standalone ${PILL[order.status] || ''}`}>{statusLabel(order.status)}</span>
            </div>
            <div className="tfe-slab__body">
                <dl className="ticket-order__facts">
                    {order.box_name ? (
                        <div><dt>Box</dt><dd>{order.box_name} · {order.quantity} seats, the whole box</dd></div>
                    ) : (
                        <>
                            {order.tier_name && (
                                <div>
                                    <dt>Seats</dt>
                                    <dd>
                                        {order.tier_name}
                                        {order.block_code && <> · Block {order.block_code}{order.block_stand && `, ${order.block_stand}`}</>}
                                    </dd>
                                </div>
                            )}
                            {order.seat_label && <div><dt>Where</dt><dd>{order.seat_label}</dd></div>}
                            <div><dt>Quantity</dt><dd>{order.quantity} × {formatMoney(order.unit_price, order.currency)}</dd></div>
                        </>
                    )}
                    <div className="ticket-order__total"><dt>Total</dt><dd>{formatMoney(order.total, order.currency)}</dd></div>
                </dl>
            </div>
        </section>
    );
}

/** Seconds left on the hold, ticking; reloads the order once it runs out. */
function useHoldLeft(expiresAt) {
    const [left, setLeft] = useState(() => holdLeft(expiresAt));

    useEffect(() => {
        if (!expiresAt) return undefined;
        const id = setInterval(() => {
            const next = holdLeft(expiresAt);
            setLeft(next);
            if (next <= 0) {
                clearInterval(id);
                // The server releases it on this read.
                router.reload({ only: ['order', 'checkout', 'mpesaAttempt'] });
            }
        }, 1000);

        return () => clearInterval(id);
    }, [expiresAt]);

    return left;
}

function PayPanel({ order, checkout, mpesaAttempt, mpesaPhone }) {
    const methods = checkout.methods || [];
    const [method, setMethod] = useState(methods.includes(order.paid_with) ? order.paid_with : methods[0]);
    const [phone, setPhone] = useState(mpesaPhone || '');
    const [busy, setBusy] = useState(false);
    const left = useHoldLeft(order.expires_at);

    const pay = (e) => {
        e.preventDefault();
        setBusy(true);
        router.post(route('fan.tickets.orders.pay', order.id), { method, phone }, { preserveScroll: true, onFinish: () => setBusy(false) });
    };

    return (
        <section className="tfe-slab" aria-labelledby="order-pay-title">
            <div className="tfe-slab__header">
                <div>
                    <h2 className="tfe-slab__title" id="order-pay-title">Pay {formatMoney(order.total, order.currency)}</h2>
                    <p className="tfe-slab__title-sub" aria-live="polite">
                        {left > 0
                            ? <>Your seats are held for <strong>{formatHoldLeft(left)}</strong>.</>
                            : 'Your hold has ended.'}
                    </p>
                </div>
            </div>
            <form className="tfe-slab__body" onSubmit={pay}>
                {mpesaAttempt?.status === 'failed' && (
                    <p className="tfe-form-error" role="alert">The M-Pesa prompt was cancelled or ran out. You can try again.</p>
                )}

                {methods.length === 0 ? (
                    <p className="tfe-form-help">Online payment is not available for this order.</p>
                ) : (
                    <fieldset className="ticket-order__methods">
                        <legend className="tfe-form-label">Pay with</legend>
                        {methods.map((m) => (
                            <label key={m} className="tfe-check">
                                <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} />
                                <span>{METHOD_LABELS[m] || m}</span>
                            </label>
                        ))}
                    </fieldset>
                )}

                {method === 'mpesa' && (
                    <div className="tfe-form-field">
                        <label className="tfe-form-label" htmlFor="order-phone">M-Pesa number</label>
                        <input
                            id="order-phone" type="tel" inputMode="tel" autoComplete="tel"
                            className="tfe-input" placeholder="0712 345 678"
                            value={phone} onChange={(e) => setPhone(e.target.value)}
                        />
                        <p className="tfe-form-help">A prompt comes to this phone. Enter your M-Pesa PIN there.</p>
                    </div>
                )}

                <button type="submit" className="tfe-btn tfe-btn--filled w-100 justify-content-center mt-3" disabled={busy || left <= 0 || !method}>
                    <i className="fas fa-lock" aria-hidden="true" /> {busy ? 'Starting payment…' : `Pay ${formatMoney(order.total, order.currency)}`}
                </button>

                {checkout.mode === 'demo' && (
                    <p className="tfe-form-help mt-2 mb-0">Demo checkout: no money moves, and the order is confirmed at once.</p>
                )}
            </form>
        </section>
    );
}

function MpesaWaiting({ order }) {
    const left = useHoldLeft(order.expires_at);

    return (
        <section className="tfe-slab" aria-labelledby="order-mpesa-title">
            <div className="tfe-slab__body ticket-order__waiting" role="status">
                <i className="fas fa-mobile-alt" aria-hidden="true" />
                <h2 className="tfe-slab__title" id="order-mpesa-title">Check your phone</h2>
                <p>Enter your M-Pesa PIN on the prompt to pay. This page updates by itself once Safaricom confirms.</p>
                {left > 0 && <p className="tfe-form-help">Seats held for {formatHoldLeft(left)}, and for as long as the prompt is open.</p>}
            </div>
        </section>
    );
}

function MpesaWatcher() {
    usePoll(3000, { only: ['order', 'mpesaAttempt', 'checkout'] }, { keepAlive: false });
    return null;
}

function Confirmed({ order }) {
    return (
        <section className="tfe-slab" aria-labelledby="order-done-title">
            <div className="tfe-slab__body">
                <h2 className="tfe-slab__title" id="order-done-title"><i className="fas fa-check-circle" aria-hidden="true" /> Your tickets are confirmed</h2>
                <dl className="ticket-order__facts">
                    {order.paid_at && <div><dt>Paid</dt><dd>{formatDateTime(order.paid_at)}</dd></div>}
                    <div><dt>Paid with</dt><dd>{METHOD_LABELS[order.paid_with] || order.paid_with}</dd></div>
                    <div><dt>Reference</dt><dd>{order.reference}</dd></div>
                </dl>
                <Link href={route('fan.tickets.purchases')} className="tfe-btn tfe-btn--filled mt-3">
                    <i className="fas fa-ticket-alt" aria-hidden="true" /> My tickets
                </Link>
            </div>
        </section>
    );
}

function Expired() {
    return (
        <section className="tfe-slab" aria-labelledby="order-expired-title">
            <div className="tfe-slab__body">
                <h2 className="tfe-slab__title" id="order-expired-title">Your hold ended</h2>
                <p>This order was not paid in time, so its seats went back on sale. Nothing was charged.</p>
                <Link href={route('fan.tickets.index')} className="tfe-btn tfe-btn--filled mt-2">
                    Pick seats again
                </Link>
            </div>
        </section>
    );
}

function RefundDue({ order }) {
    return (
        <section className="tfe-slab" aria-labelledby="order-refund-title">
            <div className="tfe-slab__body">
                <h2 className="tfe-slab__title" id="order-refund-title">A refund is due</h2>
                <p>
                    Your payment of {formatMoney(order.total, order.currency)} arrived after the hold ended, and the seats
                    had already gone back on sale. You hold no seats for this order, and the payment will be refunded.
                    Quote reference <strong>{order.reference}</strong> if you need to ask about it.
                </p>
            </div>
        </section>
    );
}
