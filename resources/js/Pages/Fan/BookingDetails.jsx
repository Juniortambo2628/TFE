import React, { useState } from 'react';
import { Link, router, usePoll } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, FactList, RecordList } from '@/Components/Common/DashboardBlocks';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import MobileActionBar from '@/Components/Common/MobileActionBar';
import StepFlow from '@/Components/Common/StepFlow';
import TfeModal from '@/Components/Common/TfeModal';
import { bookingTimeline } from '@/lib/tripTimeline';
import { formatDateTime, formatDay, formatMoney, statusLabel } from '@/lib/utils';

const TONE = { confirmed: 'approved', pending_payment: 'pending', cancelled: 'rejected' };

/** One booking: how far the trip is, what is owed and every way to pay it, and what it includes. */
export default function BookingDetails({
    booking, matches = [], checkout = null, mpesa = null, mpesaDirect = false, mpesaAttempt = null, mpesaPhone = null, timeline = {}, savingsLinks = [],
}) {
    const currency = booking.currency || 'USD';
    const due = booking.total_amount - booking.amount_paid;
    const unpaid = booking.status === 'pending_payment';
    const until = booking.expires_at ? formatDateTime(booking.expires_at) : null;
    const [paying, setPaying] = useState(false);
    const [phoneOpen, setPhoneOpen] = useState(false);

    // Direct Daraja collects the number first; the hosted Paystack path asks
    // for it on their own page, and demo settles without any prompt.
    const needsPhone = mpesaDirect && checkout !== 'demo';
    const waiting = mpesaAttempt?.status === 'pending';

    const payNow = (method = 'card', phone = null) => {
        setPaying(method);
        router.post(route('fan.bookings.pay', booking.id), phone ? { method, phone } : { method }, { onFinish: () => setPaying(false) });
    };
    const openMpesa = () => (needsPhone ? setPhoneOpen(true) : payNow('mpesa'));

    const steps = bookingTimeline({
        status: booking.status,
        total: booking.total_amount,
        paid: booking.amount_paid,
        matchCount: matches.length,
        ticketsBought: timeline.tickets_bought || 0,
        firstMatchAt: timeline.first_match_at || null,
    });
    const arranging = steps.find((s) => s.key === 'arrangements')?.detail;
    const pay = { booking, currency, due, until, checkout, mpesa, mpesaDirect, needsPhone, waiting, failed: mpesaAttempt?.status === 'failed', paying, payNow, openMpesa, savingsLinks };

    return (
        <FanLayout title={booking.package_name}>
            <DashboardPage
                hero={{
                    title: booking.package_name,
                    subtitle: `Booking ${String(booking.id).padStart(6, '0')} · ${statusLabel(booking.status)}`,
                    breadcrumbs: [{ label: 'Journey', href: route('fan.journey', {}, false) }, { label: 'Booking' }],
                }}
                summary={<Figures items={[
                    { label: 'Total', value: formatMoney(booking.total_amount, currency) },
                    { label: 'Paid', value: formatMoney(booking.amount_paid, currency) },
                    { label: 'Still to pay', value: formatMoney(due, currency) },
                ]} />}
                toolbar={{ actions: [
                    { id: 'tickets', label: 'Match tickets', icon: 'fa-ticket-alt', href: route('fan.tickets.index', {}, false) },
                    { id: 'contact', label: 'Contact travel partner', icon: 'fa-headset', href: route('fan.communication', {}, false) },
                ] }}
                sectionsTitle="Booking"
                sections={[
                    {
                        id: 'trip',
                        label: unpaid ? 'Trip and payment' : 'Your trip',
                        icon: 'fa-suitcase-rolling',
                        render: () => (
                            <div className="dash-blocks">
                                <div>
                                    <StepFlow variant="inline" steps={steps} />
                                    {arranging && (
                                        <p className="dash-note">
                                            {arranging}.
                                            {matches.length > (timeline.tickets_bought || 0) && <> <Link href={route('fan.tickets.index')}>Get your match tickets</Link>.</>}
                                        </p>
                                    )}
                                </div>
                                {unpaid && <DashboardSection title="Pay for this booking"><PayPanel {...pay} /></DashboardSection>}
                                <DashboardSection title="What is booked">
                                    <FactList facts={[
                                        ['Status', <Pill key="s" tone={TONE[booking.status] || 'info'}>{statusLabel(booking.status)}</Pill>],
                                        ['Flight', booking.flight_info ? statusLabel(booking.flight_info) : 'To be arranged'],
                                        ['Stay', booking.accommodation ? statusLabel(booking.accommodation) : 'To be arranged'],
                                        ['Booked', booking.booking_date && formatDay(booking.booking_date)],
                                    ]} />
                                </DashboardSection>
                            </div>
                        ),
                    },
                    {
                        id: 'matches',
                        label: 'Matches',
                        icon: 'fa-futbol',
                        count: matches.length,
                        render: () => (matches.length ? (
                            <RecordList rows={matches.map((m) => ({
                                id: m.id,
                                icon: 'fa-futbol',
                                title: `${m.home_team} vs ${m.away_team}`,
                                text: [formatDay(m.date), m.time, m.venue].filter(Boolean).join(' · '),
                                end: m.stage,
                            }))} />
                        ) : <EmptyRecords icon="fa-futbol" title="No matches in this booking" body="It covers the trip only. Match tickets are bought on their own." />),
                    },
                ]}
            />

            {unpaid && <PhonePayBar {...pay} />}
            {phoneOpen && (
                <PhoneDialog
                    amount={mpesa}
                    number={mpesaPhone}
                    onClose={() => setPhoneOpen(false)}
                    onSend={(digits) => { setPhoneOpen(false); payNow('mpesa', digits); }}
                />
            )}
            {/* Only while a prompt is live: it asks for the booking again until the attempt settles. */}
            {waiting && <MpesaWatcher />}
        </FanLayout>
    );
}

const demo = (checkout) => (checkout === 'demo' ? ' (demo)' : '');

/** Every way to pay what is left. While an M-Pesa prompt is live the others stand down: the same balance could be paid twice. */
function PayPanel({ booking, currency, due, until, checkout, mpesa, mpesaDirect, needsPhone, waiting, failed, paying, payNow, openMpesa, savingsLinks }) {
    if (waiting) {
        return (
            <div className="dash-next" role="status">
                <i className="fas fa-mobile-alt" aria-hidden="true" />
                <div className="dash-next__words">
                    <strong>Check your phone</strong>
                    <span>We sent an M-Pesa prompt for {formatMoney(Math.round(mpesa || 0), 'KES')}. Enter your PIN to approve it; this page updates on its own.</span>
                </div>
            </div>
        );
    }
    const help = checkout === 'mpesa'
        ? 'M-Pesa prompts come straight from Safaricom. TFE never sees your M-Pesa PIN.'
        : needsPhone
            ? 'Card payments run through Paystack, M-Pesa prompts come from Safaricom. TFE never sees your card or M-Pesa PIN.'
            : 'Secure payment by Paystack. TFE never sees your card or M-Pesa PIN.';
    return (
        <>
            <p className="dash-text">
                {formatMoney(due, currency)} is still to pay to secure this booking.{until && ` It is held until ${until}.`}
            </p>
            {failed && <p className="tfe-form-error" role="alert">Your M-Pesa payment did not go through: the prompt expired or was cancelled. You can try again.</p>}
            {checkout ? (
                <>
                    <div className="dash-actions">
                        {mpesa !== null && (
                            <button type="button" className="tfe-btn tfe-btn--filled" onClick={openMpesa} disabled={Boolean(paying)}>
                                <i className="fas fa-mobile-alt" aria-hidden="true" />
                                {paying === 'mpesa' ? 'Opening M-Pesa…' : `Pay ${formatMoney(Math.round(mpesa), 'KES')} with M-Pesa${demo(checkout)}`}
                            </button>
                        )}
                        {checkout !== 'mpesa' && (
                            <button type="button" className={`tfe-btn ${mpesa === null ? 'tfe-btn--filled' : ''}`} onClick={() => payNow('card')} disabled={Boolean(paying)}>
                                <i className="fas fa-credit-card" aria-hidden="true" />
                                {paying === 'card' ? 'Opening checkout…' : `Pay ${formatMoney(due, currency)} by card${demo(checkout)}`}
                            </button>
                        )}
                    </div>
                    <p className="dash-note">{help}</p>
                </>
            ) : booking.partner_pay_url ? (
                <a href={booking.partner_pay_url} target="_blank" rel="noreferrer" className="tfe-btn tfe-btn--filled">
                    <i className="fas fa-external-link-alt" aria-hidden="true" /> Complete on partner
                </a>
            ) : (
                <p className="dash-note">Online payment is not switched on yet. <Link href={route('fan.communication')}>Message your partner</Link> to arrange it.</p>
            )}
            {savingsLinks.length > 0 && <PayFromSavings booking={booking} links={savingsLinks} currency={currency} due={due} />}
        </>
    );
}

/** Phones: the way to pay is pinned to the bottom, whichever way it is. */
function PhonePayBar({ booking, currency, due, until, checkout, mpesa, waiting, paying, payNow, openMpesa }) {
    const balance = `Balance ${formatMoney(due, currency)}`;
    if (!checkout) {
        return (
            <MobileActionBar note={booking.partner_pay_url ? `${balance} · paid on the partner's checkout` : 'Online payment is not switched on yet. Message your partner to arrange payment.'}>
                {booking.partner_pay_url ? (
                    <a href={booking.partner_pay_url} target="_blank" rel="noreferrer" className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-external-link-alt" aria-hidden="true" /> Complete on partner
                    </a>
                ) : (
                    <Link href={route('fan.communication')} className="tfe-btn"><i className="fas fa-headset" aria-hidden="true" /> Contact partner</Link>
                )}
            </MobileActionBar>
        );
    }
    return (
        <MobileActionBar note={waiting ? 'Check your phone and enter your M-Pesa PIN to finish paying.' : `${balance}${until ? ` · held until ${until}` : ''}`}>
            {!waiting && mpesa !== null && (
                <button type="button" className="tfe-btn tfe-btn--filled" disabled={Boolean(paying)} onClick={openMpesa}><i className="fas fa-mobile-alt" aria-hidden="true" /> M-Pesa</button>
            )}
            {!waiting && checkout !== 'mpesa' && (
                <button type="button" className={`tfe-btn ${mpesa === null ? 'tfe-btn--filled' : ''}`} disabled={Boolean(paying)} onClick={() => payNow('card')}>
                    <i className="fas fa-credit-card" aria-hidden="true" /> {mpesa === null ? 'Pay now' : 'Card'}
                </button>
            )}
        </MobileActionBar>
    );
}

/** Direct M-Pesa: the number first, then the prompt goes out. */
function PhoneDialog({ amount, number, onClose, onSend }) {
    const [phone, setPhone] = useState(number || '');
    const [error, setError] = useState(null);
    const submit = (e) => {
        e.preventDefault();
        const digits = String(phone).replace(/\D/g, '');
        if (/^(?:254|0)?[71]\d{8}$/.test(digits)) onSend(digits);
        else setError('Enter a valid Safaricom number, e.g. 0712345678.');
    };
    return (
        <TfeModal
            open
            fit
            onClose={onClose}
            size="sm"
            label="M-Pesa"
            title="Pay with M-Pesa"
            heading={amount ? formatMoney(Math.round(amount), 'KES') : ''}
            subheading="Enter the number that should receive the prompt"
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    <button type="submit" form="mpesa-phone-form" className="tfe-btn tfe-btn--filled">Send prompt</button>
                </>
            )}
        >
            <form id="mpesa-phone-form" onSubmit={submit}>
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="mpesa-stk-phone">Safaricom number</label>
                    <input
                        id="mpesa-stk-phone"
                        className="tfe-input"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="0712 345 678"
                        value={phone}
                        onChange={(e) => { setPhone(e.target.value); setError(null); }}
                        aria-describedby="mpesa-stk-help"
                    />
                    {error && <p className="tfe-form-error" role="alert">{error}</p>}
                    <p className="tfe-form-help" id="mpesa-stk-help">You get a prompt on this number. Enter your M-Pesa PIN to approve the payment.</p>
                </div>
            </form>
        </TfeModal>
    );
}

function MpesaWatcher() {
    usePoll(3000, { only: ['booking', 'mpesaAttempt'] }, { keepAlive: false });
    return null;
}

/** The fan's bank pays the partner from their savings; TFE records only that the booking was paid. */
function PayFromSavings({ booking, links, currency, due }) {
    const [linkId, setLinkId] = useState(links[0].id);
    const [authorise, setAuthorise] = useState(false);
    const [busy, setBusy] = useState(false);
    const link = links.find((l) => l.id === Number(linkId)) || links[0];
    const pay = () => {
        setBusy(true);
        router.post(route('fan.bookings.pay-from-savings', booking.id), { link_id: link.id, authorise }, { onFinish: () => setBusy(false) });
    };
    return (
        <div className="dash-group">
            <h4 className="tfe-form-section">Pay from my trip savings</h4>
            {links.length > 1 && (
                <select className="tfe-select" value={linkId} onChange={(e) => setLinkId(e.target.value)} aria-label="Savings account">
                    {links.map((l) => <option key={l.id} value={l.id}>{l.bank}{l.goal ? `: ${l.goal}` : ''}</option>)}
                </select>
            )}
            <label className="tfe-check">
                <input type="checkbox" checked={authorise} onChange={(e) => setAuthorise(e.target.checked)} />
                <span>I authorise {link.bank} to pay {formatMoney(due, currency)} from my savings to the travel partner for this booking.</span>
            </label>
            <div className="dash-actions">
                <button type="button" className="tfe-btn" disabled={!authorise || busy} onClick={pay}>
                    {busy ? 'Asking your bank…' : `Pay ${formatMoney(due, currency)} from savings`}
                </button>
            </div>
            <p className="dash-note">You confirm your password first. Your bank checks the balance and pays the partner directly.</p>
        </div>
    );
}
