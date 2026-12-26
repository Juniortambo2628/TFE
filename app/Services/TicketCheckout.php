<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\TicketPurchase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Paying for a held ticket order (Nov 2026), on the same two rails as a
 * booking (see BookingPaymentController):
 *
 *   card   → Paystack hosted checkout
 *   mpesa  → direct Daraja STK push when configured, else Paystack's
 *            mobile_money checkout
 *   demo   → local/testing with no gateway: settles at once, as bookings do
 *
 * `virtual_card` (the Ecobank demo card) is a demo-only method: it moves no
 * money, so it is offered only when the whole checkout is a demo.
 *
 * `start()` returns what happened rather than a response, so the ticket
 * dialog and the order page can each answer in their own way:
 *   ['settled' => status]  ['redirect' => url]  ['prompt' => kes]  ['error' => message]
 */
class TicketCheckout
{
    public function __construct(
        private PaystackService $paystack,
        private MpesaService $mpesa,
        private TicketSettlement $settlement,
    ) {}

    /**
     * How an order in `$currency` for `$amount` is paid here: 'demo',
     * 'live', or null when no rail can take it.
     */
    public function mode(string $currency, float $amount): ?string
    {
        if ($this->paystack->demo() && ! $this->directStk($currency, $amount)) {
            return 'demo';
        }

        return $this->methods($currency, $amount) ? 'live' : null;
    }

    /**
     * The methods a fan may pick for this order, in the order to show them.
     *
     * @return array<int, string>
     */
    public function methods(string $currency, float $amount): array
    {
        if ($this->paystack->demo() && ! $this->directStk($currency, $amount)) {
            return ['card', 'mpesa', 'virtual_card'];
        }

        $methods = [];

        if ($this->paystack->enabled() && $this->paystack->supports($currency)) {
            $methods[] = 'card';
        }

        if ($this->directStk($currency, $amount)
            || ($this->paystack->enabled() && $this->paystack->mpesaAmount($amount, $currency) !== null)) {
            $methods[] = 'mpesa';
        }

        return $methods;
    }

    public function start(TicketPurchase $purchase, string $method, ?string $phone, string $callbackUrl): array
    {
        // One attempt at a time, or a double click sends two prompts.
        $lock = Cache::lock('order-pay:'.$purchase->id, 90);
        if (! $lock->get()) {
            return ['error' => 'A payment for this order is already being made. Give it a moment.'];
        }

        try {
            return $this->attempt($purchase->refresh(), $method, $phone, $callbackUrl);
        } finally {
            $lock->release();
        }
    }

    private function attempt(TicketPurchase $purchase, string $method, ?string $phone, string $callbackUrl): array
    {
        if (! $purchase->isPayable()) {
            return ['error' => $purchase->isPending()
                ? 'Your hold on these seats has ended. Pick your seats again.'
                : 'This order has nothing left to pay.'];
        }

        $amount = (float) $purchase->total;
        $currency = $purchase->currency ?: 'USD';

        if (! in_array($method, $this->methods($currency, $amount), true)) {
            return ['error' => 'That way to pay is not available for this order. Choose another.'];
        }

        $reference = 'TFE-T'.$purchase->id.'-'.Str::upper(Str::random(8));

        // Configured Daraja keys are an explicit opt-in to real (sandbox)
        // pushes, so this comes BEFORE the demo short-circuit, as for bookings.
        if ($method === 'mpesa' && $this->directStk($currency, $amount)) {
            return $this->stk($purchase, $amount, $currency, $reference, $phone);
        }

        if ($this->paystack->demo()) {
            return ['settled' => $this->settlement->settle($purchase, $reference, 'demo')];
        }

        $chargeAmount = $amount;
        $chargeCurrency = $currency;
        $channels = null;

        if ($method === 'mpesa') {
            [$chargeAmount, $chargeCurrency, $channels] = [$this->paystack->mpesaAmount($amount, $currency), 'KES', ['mobile_money']];
        }

        Payment::create([
            'user_id' => $purchase->user_id,
            'ticket_purchase_id' => $purchase->id,
            'amount' => $chargeAmount,
            'currency' => $chargeCurrency,
            'settles_amount' => $amount,
            'payment_method' => $method === 'mpesa' ? 'mpesa' : 'paystack',
            'transaction_id' => $reference,
            'status' => 'pending',
        ]);

        try {
            $url = $this->paystack->initialize(
                $purchase->user->email, $chargeAmount, $chargeCurrency, $reference, $callbackUrl, $channels,
            );
        } catch (\Throwable $e) {
            Log::error('Paystack initialize failed for a ticket order: '.$e->getMessage());
            Payment::where('transaction_id', $reference)->update(['status' => 'failed']);

            return ['error' => 'We could not reach the payment provider. Please try again.'];
        }

        return ['redirect' => $url];
    }

    /**
     * Paystack sent the fan back. Verify server-side; the amount and currency
     * must match what we asked for, or a tampered checkout could pay for dear
     * seats with a cheap payment (the Sprint-65 rule).
     *
     * @return array{0: bool, 1: string} [ok, message]
     */
    public function verifyPaystack(TicketPurchase $purchase, string $reference): array
    {
        $payment = Payment::where('ticket_purchase_id', $purchase->id)->where('transaction_id', $reference)->first();

        if (! $payment) {
            return [false, 'Unknown payment reference.'];
        }

        if ($payment->status === 'completed') {
            return [true, 'Payment already received.'];
        }

        try {
            [$paid, $amount, $currency] = $this->paystack->verify($reference);
        } catch (\Throwable $e) {
            Log::error('Paystack verify failed for a ticket order: '.$e->getMessage());

            return [false, 'We could not confirm the payment yet. Refresh in a minute.'];
        }

        if (! $paid || $currency !== strtoupper($payment->currency) || $amount + 0.001 < (float) $payment->amount) {
            $payment->markFailed();

            return [false, 'Payment was not completed.'];
        }

        $status = $this->settlement->settle($purchase, $reference, $payment->payment_method, $payment);

        return [true, $status === TicketPurchase::REFUND_DUE
            ? 'Your payment arrived after the hold ended and the seats were released. It will be refunded.'
            : 'Payment received. Your tickets are confirmed.'];
    }

    /** The M-Pesa prompt in flight (or just failed) for this order, if any. */
    public function mpesaAttempt(TicketPurchase $purchase): ?Payment
    {
        $attempt = Payment::where('ticket_purchase_id', $purchase->id)
            ->where('payment_method', 'mpesa')
            ->whereNotNull('gateway_reference')
            ->whereIn('status', ['pending', 'failed'])
            ->where('created_at', '>=', now()->subMinutes(MpesaService::PENDING_TTL_MINUTES))
            ->latest('id')
            ->first();

        if ($attempt) {
            $this->mpesa->recover($attempt);
        }

        return $attempt;
    }

    private function directStk(string $currency, float $amount): bool
    {
        return $this->mpesa->configured() && $this->mpesa->kesAmount($amount, $currency) !== null;
    }

    private function stk(TicketPurchase $purchase, float $amount, string $currency, string $reference, ?string $phone): array
    {
        // Daraja takes whole shillings; store exactly what it will charge so
        // the callback's amount check cannot trip on rounding.
        $kes = (float) (int) round($this->mpesa->kesAmount($amount, $currency));

        if ($kes < 1) {
            return ['error' => 'This order is too small for an M-Pesa payment.'];
        }

        $phone = $this->mpesa->normalizePhone($phone);
        if (! $phone) {
            return ['error' => 'Enter a valid Safaricom number, e.g. 0712345678.'];
        }

        // One live prompt at a time, or the fan could be charged twice.
        Payment::where('ticket_purchase_id', $purchase->id)->where('payment_method', 'mpesa')
            ->where('status', 'pending')->whereNotNull('gateway_reference')
            ->where('created_at', '<', now()->subMinutes(MpesaService::PENDING_TTL_MINUTES))
            ->update(['status' => 'failed']);

        $live = Payment::where('ticket_purchase_id', $purchase->id)->where('payment_method', 'mpesa')
            ->where('status', 'pending')->whereNotNull('gateway_reference')
            ->exists();

        if ($live) {
            return ['error' => 'An M-Pesa prompt is already waiting on your phone. Enter your PIN, or wait for it to expire.'];
        }

        $payment = Payment::create([
            'user_id' => $purchase->user_id,
            'ticket_purchase_id' => $purchase->id,
            'amount' => $kes,
            'currency' => 'KES',
            'settles_amount' => $amount,
            'payment_method' => 'mpesa',
            'transaction_id' => $reference,
            'status' => 'pending',
        ]);

        $result = $this->mpesa->stkPush($kes, $phone, 'TFE-T'.$purchase->id, 'Tickets', $this->mpesa->callbackUrl($reference));

        $checkoutId = $result['CheckoutRequestID'] ?? null;
        if ((string) ($result['ResponseCode'] ?? '') !== '0' || ! filled($checkoutId)) {
            $payment->update(['status' => 'failed']);
            $detail = $result['ResponseDescription'] ?? $result['CustomerMessage'] ?? null;

            return ['error' => 'M-Pesa could not start the prompt'.($detail ? ': '.$detail : '. Please try again.')];
        }

        $payment->update(['gateway_reference' => $checkoutId]);

        return ['prompt' => $kes];
    }
}
