import React, { useEffect, useState } from 'react';
import { Link, router, usePoll } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, FactList } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords, Pill } from '@/Components/Common/RecordsPage';
import { ORDER_TONE } from '@/Pages/Fan/Tickets/Purchases';
import { formatKickoff, formatMoney, formatDateTime, statusLabel } from '@/lib/utils';
import { holdLeft, formatHoldLeft, METHOD_LABELS } from '@/lib/ticketOrder';
import '../../../../css/tickets.css';

const FORM = 'order-pay-form';
const TITLE = { pending_payment: 'Pay for your tickets', confirmed: 'Your tickets', expired: 'Your hold ended', refund_due: 'A refund is due' };

/**
 * One ticket order (Nov 2026): pay for a held order, wait for an M-Pesa
 * prompt, or read the receipt once paid. The seats are held until
 * `expires_at`; the countdown is the client's, the release is the server's.
 * What was ordered is in the side panel, what to do about it in the card.
 */
export default function TicketOrder({ order, checkout, mpesaAttempt = null, mpesaPhone = null }) {
    const pending = order.status === 'pending_payment';
    const promptLive = pending && mpesaAttempt?.status === 'pending';
    const page = {
        hero: {
            title: TITLE[order.status] || 'Your order',
            subtitle: order.match ? `${order.match.home_team} vs ${order.match.away_team}` : `Order ${order.reference}`,
            breadcrumbs: [
                { label: 'Tickets', href: route('fan.tickets.index', {}, false) },
                { label: 'My tickets', href: route('fan.tickets.purchases', {}, false) },
                { label: order.reference },
            ],
        },
        panel: { id: 'order', title: 'Your order', icon: 'fa-ticket-alt', subtitle: order.reference, content: <OrderSummary order={order} /> },
    };

    return (
        <FanLayout title={TITLE[order.status] || 'Your order'}>
            {pending && !promptLive
                ? <PayPage page={page} order={order} checkout={checkout} mpesaAttempt={mpesaAttempt} mpesaPhone={mpesaPhone} />
                : (
                    <DashboardPage {...page} card={{ title: promptLive ? 'Check your phone' : TITLE[order.status] }}>
                        {promptLive && <MpesaWaiting order={order} />}
                        {order.status === 'confirmed' && <Confirmed order={order} />}
                        {order.status === 'expired' && (
                            <EmptyRecords icon="fa-clock" title="Your hold ended" body="This order was not paid in time, so its seats went back on sale. Nothing was charged.">
                                <Link href={route('fan.tickets.index')} className="tfe-btn tfe-btn--filled">Pick seats again</Link>
                            </EmptyRecords>
                        )}
                        {order.status === 'refund_due' && (
                            <EmptyRecords
                                icon="fa-rotate-left"
                                title="A refund is due"
                                body={`Your payment of ${formatMoney(order.total, order.currency)} arrived after the hold ended, and the seats had already gone back on sale. You hold no seats for this order, and the payment will be refunded. Quote reference ${order.reference} if you need to ask about it.`}
                            />
                        )}
                    </DashboardPage>
                )}
            {promptLive && <MpesaWatcher />}
        </FanLayout>
    );
}

function OrderSummary({ order }) {
    const m = order.match;
    return (
        <DashboardSection title={<Pill tone={ORDER_TONE[order.status]}>{statusLabel(order.status)}</Pill>}>
            <FactList facts={[
                ['Match', m && `${m.home_team} vs ${m.away_team}`],
                ['Kick-off', m && formatKickoff(m.kickoff_at)],
                ['Stadium', m?.venue_name],
                ['Box', order.box_name && `${order.box_name} · ${order.quantity} seats, the whole box`],
                ['Seats', !order.box_name && (order.seat_label || [order.tier_name, order.block_code && `Block ${order.block_code}`, order.block_stand].filter(Boolean).join(' · '))],
                ['Quantity', !order.box_name && `${order.quantity} × ${formatMoney(order.unit_price, order.currency)}`],
                ['Total', formatMoney(order.total, order.currency)],
            ].filter(([, value]) => value)} />
        </DashboardSection>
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

function PayPage({ page, order, checkout, mpesaAttempt, mpesaPhone }) {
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
        <DashboardPage
            {...page}
            card={{
                title: `Pay ${formatMoney(order.total, order.currency)}`,
                description: (
                    <span aria-live="off">{left > 0 ? <>Your seats are held for <strong>{formatHoldLeft(left)}</strong>.</> : 'Your hold has ended.'}</span>
                ),
                footer: (
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={busy || left <= 0 || !method}>
                        <i className="fas fa-lock" aria-hidden="true" /> {busy ? 'Starting payment…' : `Pay ${formatMoney(order.total, order.currency)}`}
                    </button>
                ),
            }}
        >
            <form id={FORM} onSubmit={pay}>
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
                {checkout.mode === 'demo' && <p className="dash-note">Demo checkout: no money moves, and the order is confirmed at once.</p>}
            </form>
        </DashboardPage>
    );
}

function MpesaWaiting({ order }) {
    const left = useHoldLeft(order.expires_at);
    return (
        <div role="status">
            <EmptyRecords
                icon="fa-mobile-alt"
                title="Enter your M-Pesa PIN on your phone"
                body={`This page updates by itself once Safaricom confirms.${left > 0 ? ' Your seats stay held while the prompt is open.' : ''}`}
            />
        </div>
    );
}

function MpesaWatcher() {
    usePoll(3000, { only: ['order', 'mpesaAttempt', 'checkout'] }, { keepAlive: false });
    return null;
}

function Confirmed({ order }) {
    return (
        <>
            <EmptyRecords icon="fa-check" title="Your tickets are confirmed" body={`Keep reference ${order.reference} with you on matchday.`}>
                <Link href={route('fan.tickets.purchases')} className="tfe-btn tfe-btn--filled">My tickets</Link>
            </EmptyRecords>
            <FactList facts={[
                ['Paid', order.paid_at && formatDateTime(order.paid_at)],
                ['Paid with', METHOD_LABELS[order.paid_with] || order.paid_with],
                ['Reference', order.reference],
            ]} />
        </>
    );
}
