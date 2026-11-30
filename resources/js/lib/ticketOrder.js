/**
 * Ticket orders (Nov 2026): the pure half of the order page and the ticket
 * dialog. JSX-free so `node --test` loads it (tests/JS/ticketOrder.test.mjs).
 */

/** How long seats are held while the fan pays. Mirrors TicketPurchase::HOLD_MINUTES. */
export const HOLD_MINUTES = 10;

export const METHOD_LABELS = {
    card: 'Debit / credit card',
    mpesa: 'M-Pesa',
    virtual_card: 'Ecobank virtual card',
};

/** Whole seconds left on a hold ending at `expiresAt` (ISO), never below 0. */
export function holdLeft(expiresAt, now = Date.now()) {
    if (!expiresAt) return 0;
    const end = Date.parse(expiresAt);
    if (Number.isNaN(end)) return 0;

    return Math.max(0, Math.floor((end - now) / 1000));
}

/** 600 → "10:00", 59 → "0:59". */
export function formatHoldLeft(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));

    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
