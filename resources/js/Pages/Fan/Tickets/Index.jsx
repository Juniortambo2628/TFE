import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { assetPath } from '@/lib/assets';
import { Link, useForm } from '@inertiajs/react';
import { toast } from 'sonner';
import FanLayout from '@/Layouts/FanLayout';
import useUrlSearch from '@/hooks/useUrlSearch';
import DashboardPage from '@/Components/Common/DashboardPage';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import StadiumBowl from '@/Components/Common/StadiumBowl';
import TfeModal from '@/Components/Common/TfeModal';
import SeatPicker from '@/Components/Fan/SeatPicker';
import { formatMoney, formatNumber, formatKickoff } from '@/lib/utils';
import { blockAt, describeSeats, resolveTiers, upgradeFor, viewpoint } from '@/lib/stadiumBowl';
import { HOLD_MINUTES, METHOD_LABELS } from '@/lib/ticketOrder';
import '../../../../css/fan/fan-pages.css';
import '../../../../css/tickets.css';

const KICK = (s) => formatKickoff(s);

/**
 * Cheapest seat a fan can actually still buy.
 *
 * `ticket.price` is the fixture's BASE (Standard) price, so quoting it as
 * "from" understates the dear tiers and overstates the cheap ones — Upper sits
 * at 0.6x. A fixture whose cheap tiers are gone must quote the cheapest tier
 * that still has seats, not the cheapest tier that exists.
 */
function fromPrice(ticket) {
    const open = (ticket.tiers || []).filter((t) => !t.is_sold_out);
    const pool = open.length ? open : (ticket.tiers || []);

    if (!pool.length) return ticket.price;

    // A tier's own "from" price: with stand prices set, its cheapest block
    // with room can be below (or above) the tier's base price.
    return pool.reduce((lo, t) => Math.min(lo, Number(t.from_price ?? t.price)), Infinity);
}

export default function TicketsIndex({ tickets = [], purchases = [] }) {
    const [buying, setBuying] = useState(null);
    const [stage, setStage] = useState('all');
    const [query, setQuery] = useUrlSearch();
    const stages = [...new Set(tickets.map((t) => t.stage).filter(Boolean))];
    const q = query.trim().toLowerCase();
    const shown = tickets.filter((t) => (stage === 'all' || t.stage === stage)
        && [t.home_team, t.away_team, t.venue_name, t.venue_city].join(' ').toLowerCase().includes(q));

    return (
        <FanLayout title="Matchday tickets">
            <DashboardPage
                hero={{ title: 'Matchday tickets', subtitle: 'Seats from our ticketing partners, sent to you as e-tickets.', breadcrumbs: [{ label: 'Tickets' }] }}
                summary={<Figures items={[{ label: 'Matches on sale', value: tickets.length }, { label: 'My orders', value: purchases.length }]} />}
                toolbar={{
                    search: { value: query, onChange: setQuery, placeholder: 'Team, ground or city…' },
                    actions: [{ id: 'mine', label: 'My tickets', icon: 'fa-receipt', href: route('fan.tickets.purchases', {}, false) }],
                }}
                panel={{
                    id: 'tickets',
                    title: 'Stage',
                    icon: 'fa-trophy',
                    activeId: stage,
                    onChange: setStage,
                    items: [
                        { id: 'all', label: 'All matches', icon: 'fa-ticket-alt', count: tickets.length },
                        ...stages.map((s) => ({ id: s, label: s, icon: 'fa-futbol', count: tickets.filter((t) => t.stage === s).length })),
                    ],
                }}
            >
                {shown.length ? (
                    <div className="ticket-grid">
                        {shown.map((t) => <TicketCard key={t.id} ticket={t} onBuy={() => setBuying(t)} />)}
                    </div>
                ) : tickets.length ? (
                    <EmptyRecords icon="fa-ticket-alt" title="No matches found" body="Try another team, ground or stage." />
                ) : (
                    <EmptyRecords icon="fa-ticket-alt" title="No tickets on sale yet" body="Our ticketing partners put seats on sale as matches are confirmed." />
                )}
            </DashboardPage>

            {/* Keyed + conditional: useForm reads its initial values on
                FIRST mount only, so a modal mounted with ticket={null} would
                keep a null default tier for the life of the page. */}
            {buying && (
                <PurchaseModal key={buying.id} ticket={buying} onClose={() => setBuying(null)} />
            )}
        </FanLayout>
    );
}

function TicketCard({ ticket, onBuy }) {
    const accent = ticket.partner?.theme_accent || '#8b5cf6';
    return (
        <article className="ticket-card" style={{ '--partner-accent': accent }}>
            <div
                className="ticket-card__cover"
                style={ticket.hero_image ? { backgroundImage: `url(${assetPath(ticket.hero_image)})` } : undefined}
            >
                <span className="tfe-pill tfe-pill--info ticket-card__stage">{ticket.stage}</span>
            </div>

            <div className="ticket-card__body">
                <div className="ticket-card__matchup">
                    <TeamBlock name={ticket.home_team} code={ticket.home_team_code} />
                    <span className="ticket-card__vs">vs</span>
                    <TeamBlock name={ticket.away_team} code={ticket.away_team_code} />
                </div>

                <div className="ticket-card__meta">
                    <div><i className="fas fa-clock"></i> {KICK(ticket.kickoff_at)}</div>
                    <div><i className="fas fa-map-marker-alt"></i> {ticket.venue_name}</div>
                    <div className="ticket-card__meta-sub">{ticket.venue_city}, {ticket.venue_country} · Capacity {formatNumber(ticket.venue_capacity)}</div>
                </div>

                <div className="ticket-card__stock">
                    <div className="ticket-card__bar"><span style={{ width: `${ticket.sold_pct}%` }} /></div>
                    <div className="ticket-card__stock-meta">
                        <strong>{formatNumber(ticket.remaining)}</strong> seats left
                        <span>{ticket.sold_pct}% sold</span>
                    </div>
                </div>

                {ticket.partner && (
                    <Link href={`/partners/${ticket.partner.slug}`} className="ticket-card__partner">
                        <span className="ticket-card__partner-dot" />
                        <span>Sold by <strong>{ticket.partner.display_name}</strong></span>
                        {ticket.partner.verified && <i className="fas fa-check-circle" title="Verified partner"></i>}
                    </Link>
                )}

                <div className="ticket-card__foot">
                    <div className="ticket-card__price">
                        <span className="ticket-card__price-label">from</span>
                        <strong>{formatMoney(fromPrice(ticket), ticket.currency)}</strong>
                    </div>
                    <button
                        onClick={onBuy}
                        disabled={ticket.is_sold_out}
                        className={`tfe-btn ${ticket.is_sold_out ? '' : 'tfe-btn--filled'}`}
                    >
                        {ticket.is_sold_out ? 'Sold out' : (<><i className="fas fa-ticket-alt"></i> Buy tickets</>)}
                    </button>
                </div>
            </div>
        </article>
    );
}

function TeamBlock({ name, code }) {
    return (
        <div className="ticket-card__team">
            {code && <img src={`/assets/Flags/${String(code).toLowerCase()}.png`} alt={name} onError={(e) => { e.target.style.display = 'none'; }} />}
            <span>{name}</span>
        </div>
    );
}

function PurchaseModal({ ticket, onClose }) {
    const tiers = ticket?.tiers || [];
    // Default to the cheapest tier with seats left, which is what a fan
    // opening the dialog is most likely after.
    const defaultTier = [...tiers]
        .filter((t) => !t.is_sold_out)
        .sort((a, b) => (a.from_price ?? a.price) - (b.from_price ?? b.price))[0] || tiers[0] || null;

    const [step, setStep] = React.useState('seats');

    const { data, setData, post, processing, errors, transform } = useForm({
        quantity: 1,
        ticket_tier_id: defaultTier?.id ?? null,
        // Null = "best available": the server seats the order in the block
        // of this tier with the most room.
        ticket_block_id: null,
        // "row:number" for each seat the fan picked; empty = the server
        // seats the order together in the best seats left.
        seats: [],
        // A hospitality box, bought whole; set instead of a tier/block.
        ticket_box_id: null,
        // Only methods this match can actually be paid with (server-sent).
        paid_with: ticket?.checkout?.methods?.[0] ?? 'card',
        // The Safaricom number an M-Pesa prompt goes to.
        phone: '',
    });

    // The picked block's seat map, fetched when a block is picked: a fixture
    // has tens of thousands of seats and the fan looks at one block.
    const [seatMap, setSeatMap] = useState(null);
    const [seatMapError, setSeatMapError] = useState(null);

    useEffect(() => {
        setSeatMap(null);
        setSeatMapError(null);

        if (!data.ticket_block_id) return undefined;

        let live = true;
        axios.get(route('fan.tickets.blocks.seats', [ticket?.id, data.ticket_block_id]))
            .then((res) => { if (live) setSeatMap(res.data); })
            .catch(() => { if (live) setSeatMapError('Could not load the seats for this block. You can still book the best seats left.'); });

        return () => { live = false; };
    }, [ticket?.id, data.ticket_block_id]);

    const selectedSeats = data.seats.map((k) => {
        const [row, number] = k.split(':').map(Number);
        return { row, number };
    });

    const toggleSeat = ({ row, number }) => {
        const key = `${row}:${number}`;

        setData((prev) => {
            const had = prev.seats.includes(key);

            if (!had && prev.seats.length >= 10) return prev;

            const seats = had ? prev.seats.filter((k) => k !== key) : [...prev.seats, key];

            // Picked seats ARE the quantity; with none picked, keep the
            // quantity the fan typed.
            return { ...prev, seats, quantity: seats.length || prev.quantity };
        });
    };

    const submit = (e) => {
        e.preventDefault();
        // The price this dialog showed: the server never charges above it
        // (it refuses instead, if the cheap seats went in the meantime).
        transform((d) => ({ ...d, quoted_unit_price: d.ticket_box_id ? null : unit }));
        // The server holds the seats, then starts payment: the fan lands on
        // the order page (or Paystack's checkout, which returns there).
        post(route('fan.tickets.buy', ticket.id), {
            preserveScroll: true,
            onError: () => toast.error('Could not hold those seats'),
        });
    };

    if (!ticket) return null;

    const tier = tiers.find((t) => t.id === data.ticket_tier_id) || null;
    // The picked block, read from the same bowl payload the map draws.
    const bowlTier = ticket.bowl?.tiers?.find((t) => t.tier_id === data.ticket_tier_id);
    const block = bowlTier?.blocks?.find((b) => b.id === data.ticket_block_id) || null;
    // A picked block costs its own price (its stand's, else the tier's);
    // "best available" is quoted at the tier's from-price, the cheapest block
    // with room, which is the block the server picks first. An untiered
    // legacy fixture still prices off the ticket row.
    const unit = Number(block?.price ?? (tier ? (tier.from_price ?? tier.price) : ticket.price));
    // The same upgrade the map's card offers, for a fan who skipped the map:
    // from the picked block, or the tier's halfway-line block.
    const upgrade = (() => {
        if (!ticket.bowl || !tier) return null;
        const resolved = resolveTiers(ticket.bowl.tiers, ticket.bowl.capacity);
        const mine = resolved.find((t) => t.tierId === tier.id);
        if (!mine) return null;
        const from = mine.blocks.find((b) => b.blockId === data.ticket_block_id)
            || blockAt(mine, viewpoint('halfway').angle);
        return upgradeFor(resolved, mine.key, from);
    })();

    const payMethods = ticket.checkout?.methods || [];

    const seatsLeft = block ? block.remaining : (tier ? tier.remaining : ticket.remaining);
    const maxQty = Math.max(1, Math.min(10, seatsLeft));
    // A box is the whole box at the box's price.
    const box = ticket.bowl?.boxes?.find((b) => b.id === data.ticket_box_id) || null;
    const total = box ? Number(box.price) : (Number(data.quantity) || 0) * unit;

    const pickBox = (b) => setData((prev) => ({
        ...prev, ticket_box_id: b.boxId, ticket_block_id: null, seats: [],
    }));

    // Both entry points (the bowl/legend and the select below) normalise to
    // this, so there is one place that knows what picking a tier means.
    const pickTier = (tierId, remaining, blockId = null) => {
        if (!tierId) return;

        setData((prev) => ({
            ...prev,
            ticket_tier_id: tierId,
            ticket_block_id: blockId,
            ticket_box_id: null,
            // Seats belong to one block; a new pick starts with none.
            seats: prev.ticket_block_id === blockId ? prev.seats : [],
            // Clamp, or a fan who picked 8 Upper seats then switched to a VIP
            // tier with 3 left would submit a quantity the server rejects.
            quantity: Math.min(prev.quantity, Math.max(1, remaining ?? 10)),
        }));
    };

    return (
        <TfeModal
            open={!!ticket}
            onClose={onClose}
            size="lg"
            label="Matchday ticket"
            title={`${ticket.home_team} vs ${ticket.away_team}`}
            subheading={`${ticket.venue_name} · ${KICK(ticket.kickoff_at)}`}
            tabs={[
                { id: 'seats', label: 'Seats', icon: 'fas fa-chair' },
                { id: 'payment', label: 'Payment', icon: 'fas fa-credit-card' },
            ]}
            activeTab={step}
            onTabChange={setStep}
            footer={(
                <>
                    <span className="tfe-modal__foot-note">
                        {box
                            ? `${box.name} · ${box.seats} seats · ${formatMoney(box.price, ticket.currency)} for the box`
                            : tier
                            ? `${tier.name}${block ? ` · Block ${block.code}` : ''}${selectedSeats.length ? ` · ${selectedSeats.length} seat${selectedSeats.length === 1 ? '' : 's'}` : ''} · ${formatMoney(unit, ticket.currency)} each`
                            : 'Pick a tier to continue'}
                    </span>
                    <button type="button" className="tfe-btn" onClick={onClose}>Cancel</button>
                    {/* Different `key`s on purpose. Without them React reuses
                        ONE <button> and flips its type to "submit" during the
                        Continue click, and the browser then runs the submit:
                        Continue placed the order without showing Payment. */}
                    {step === 'seats' ? (
                        <button key="continue" type="button" className="tfe-btn tfe-btn--filled" onClick={() => setStep('payment')} disabled={!data.ticket_tier_id && !box}>
                            Continue
                        </button>
                    ) : (
                        <button key="pay" type="submit" form="ticket-purchase-form" disabled={processing || payMethods.length === 0} className="tfe-btn tfe-btn--filled">
                            <i className="fas fa-lock" /> Pay {formatMoney(total, ticket.currency)}
                        </button>
                    )}
                </>
            )}
        >
            <form id="ticket-purchase-form" onSubmit={submit}>

                {step === 'seats' && (<>
                {/* The bowl IS the tier picker here — clicking a tier in the
                    map or its legend selects it. The tier rows behind it are
                    the same ones this form submits, so the map cannot show one
                    thing and the purchase charge another. */}
                {ticket.bowl && (
                    <div className="ticket-modal__bowl">
                        <StadiumBowl
                            bowls={ticket.bowl}
                            height={320}
                            selectable
                            selectedTierKey={tier?.key ?? null}
                            selectedBlockCode={block?.code ?? null}
                            seatMap={seatMap}
                            selectedSeats={selectedSeats}
                            onSeatToggle={toggleSeat}
                            selectedBoxCode={box ? String(box.code) : null}
                            onBoxSelect={pickBox}
                            onTierSelect={(t, b) => pickTier(t.tierId, b ? b.remaining : t.remaining, b?.blockId ?? null)}
                            note="Pick a block on the map, or a tier for the best available block. Your seats in an order sit together; seat numbers are confirmed on your e-Ticket."
                        />
                    </div>
                )}

                {box && (
                    <div className="ticket-modal__seats">
                        <span className="tfe-form-label">Hospitality box</span>
                        <p>{box.name} · {box.seats} seats, the whole box · {formatMoney(box.price, ticket.currency)}</p>
                        <button type="button" className="ticket-modal__link" onClick={() => setData('ticket_box_id', null)}>
                            Book seats in the stands instead
                        </button>
                        {errors.ticket_box_id && <p className="tfe-form-error">{errors.ticket_box_id}</p>}
                    </div>
                )}

                {!box && tiers.length > 0 && (
                    <>
                        <label className="tfe-form-label" htmlFor="tier">Seating tier</label>
                        <select
                            id="tier"
                            className="tfe-select"
                            value={data.ticket_tier_id ?? ''}
                            onChange={(e) => {
                                const picked = tiers.find((t) => t.id === Number(e.target.value));
                                if (picked) pickTier(picked.id, picked.remaining);
                            }}
                        >
                            {tiers.map((t) => (
                                <option key={t.id} value={t.id} disabled={t.is_sold_out}>
                                    {t.name} — {t.from_price != null && t.from_price !== t.price ? 'from ' : ''}
                                    {formatMoney(t.from_price ?? t.price, ticket.currency)}
                                    {t.is_sold_out ? ' · sold out' : ` · ${formatNumber(t.remaining)} left`}
                                </option>
                            ))}
                        </select>
                        {errors.ticket_tier_id && <p className="tfe-form-error">{errors.ticket_tier_id}</p>}

                        <p className="tfe-form-help">
                            {block ? (
                                <>
                                    Block {block.code} · {formatNumber(block.remaining)} seats left.{' '}
                                    <button
                                        type="button"
                                        className="ticket-modal__link"
                                        onClick={() => pickTier(tier.id, tier.remaining)}
                                    >
                                        Use best available instead
                                    </button>
                                </>
                            ) : (
                                'Best available block in this tier, with your seats together.'
                            )}
                        </p>
                        {errors.ticket_block_id && <p className="tfe-form-error">{errors.ticket_block_id}</p>}

                        {seatMap && seatMap.block_id === data.ticket_block_id && (
                            <SeatPicker seatMap={seatMap} selected={selectedSeats} onToggle={toggleSeat} />
                        )}
                        {seatMapError && <p className="tfe-form-help">{seatMapError}</p>}
                        {(errors.seats || errors['seats.0']) && (
                            <p className="tfe-form-error">{errors.seats || errors['seats.0']}</p>
                        )}
                    </>
                )}

                </>)}

                {step === 'payment' && (<>
                {box ? (
                    <div className="ticket-modal__seats">
                        <span className="tfe-form-label">Your box</span>
                        <p>{box.name} · {box.seats} seats, the whole box</p>
                        <button type="button" className="ticket-modal__link" onClick={() => setStep('seats')}>
                            Change
                        </button>
                    </div>
                ) : selectedSeats.length > 0 ? (
                    <div className="ticket-modal__seats">
                        <span className="tfe-form-label">Your seats</span>
                        <p>
                            {selectedSeats.length} seat{selectedSeats.length === 1 ? '' : 's'} in block {block?.code}:{' '}
                            {describeSeats(selectedSeats)}
                        </p>
                        <button type="button" className="ticket-modal__link" onClick={() => setStep('seats')}>
                            Change seats
                        </button>
                    </div>
                ) : (
                    <>
                        <label className="tfe-form-label" htmlFor="qty">
                            Quantity (max {maxQty})
                        </label>
                        <input
                            id="qty" type="number" min="1" max={maxQty}
                            className="tfe-input"
                            value={data.quantity}
                            onChange={(e) => setData('quantity', Number(e.target.value))}
                        />
                    </>
                )}
                {errors.quantity && <p className="tfe-form-error">{errors.quantity}</p>}

                {payMethods.length === 0 ? (
                    <p className="tfe-form-error" style={{ marginTop: 16 }}>Online payment is not available for this match yet.</p>
                ) : (
                    <>
                        <label className="tfe-form-label" htmlFor="paid_with" style={{ marginTop: 16 }}>Pay with</label>
                        <select
                            id="paid_with" className="tfe-select"
                            value={data.paid_with}
                            onChange={(e) => setData('paid_with', e.target.value)}
                        >
                            {payMethods.map((m) => <option key={m} value={m}>{METHOD_LABELS[m] || m}</option>)}
                        </select>
                    </>
                )}
                {errors.paid_with && <p className="tfe-form-error">{errors.paid_with}</p>}

                {data.paid_with === 'mpesa' && (
                    <>
                        <label className="tfe-form-label" htmlFor="ticket-phone" style={{ marginTop: 12 }}>M-Pesa number</label>
                        <input
                            id="ticket-phone" type="tel" inputMode="tel" autoComplete="tel"
                            className="tfe-input" placeholder="0712 345 678"
                            value={data.phone}
                            onChange={(e) => setData('phone', e.target.value)}
                        />
                    </>
                )}

                {upgrade && !box && (
                    <p className="tfe-form-help ticket-modal__upgrade">
                        <i className="fas fa-arrow-circle-up" aria-hidden="true" /> {upgrade.tier.name} is
                        {' '}{formatMoney(upgrade.extra, ticket.currency)} more a seat.{' '}
                        <button
                            type="button"
                            className="ticket-modal__link"
                            onClick={() => {
                                const b = upgrade.block?.blockId && !upgrade.block.isSoldOut ? upgrade.block : null;
                                pickTier(upgrade.tier.tierId, b ? b.remaining : upgrade.tier.remaining, b?.blockId ?? null);
                                setStep('seats');
                            }}
                        >
                            Upgrade{upgrade.block?.blockId ? ` to block ${upgrade.block.code}` : ''}
                        </button>
                    </p>
                )}

                <div className="ticket-modal__total">
                    <span>Total</span>
                    <strong>{formatMoney(total, ticket.currency)}</strong>
                </div>

                <p className="ticket-modal__disclaimer">
                    Your seats are held for {HOLD_MINUTES} minutes while you pay.
                    {ticket.checkout?.mode === 'demo' && ' Demo checkout: no money moves.'}
                </p>
                </>)}
            </form>
        </TfeModal>
    );
}
