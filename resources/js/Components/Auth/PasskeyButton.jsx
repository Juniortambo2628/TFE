import { useState } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { startAuthentication } from '@simplewebauthn/browser';

const PROBLEMS = {
    SecurityError: 'Passkeys need a real domain or localhost — a bare IP address will not work.',
    InvalidStateError: 'No passkey is registered for this device yet. Sign in with your password and add one under Security.',
};

/**
 * Prove it's you with a passkey: `options` and `verify` are route names.
 * `extra()` gives what to send with each: { query, body }.
 */
export default function PasskeyButton({ options, verify, label, extra = () => ({}) }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const start = async () => {
        setBusy(true);
        setError(null);
        const { query = {}, body = {} } = extra();
        try {
            const challenge = await axios.get(route(options), { params: query });
            const credential = await startAuthentication({ optionsJSON: challenge.data });
            // The server redirects on success.
            router.post(route(verify), { credential, ...body }, {
                onError: (err) => setError(err.passkey || 'That passkey could not be verified. Try your password instead.'),
                onFinish: () => setBusy(false),
            });
        } catch (err) {
            // Closing the device's own prompt is not a problem to report.
            if (err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') {
                setError(PROBLEMS[err?.name] || err?.response?.data?.message || 'Passkeys are unavailable right now. Please use your password.');
            }
            setBusy(false);
        }
    };

    return (
        <div className="tfe-auth-passkey">
            <button type="button" className="tfe-auth-button" onClick={start} disabled={busy}>
                <i className={busy ? 'fas fa-circle-notch fa-spin' : 'fas fa-fingerprint'} aria-hidden="true" />
                {busy ? 'Waiting for your passkey…' : label}
            </button>
            {error && <p className="tfe-auth-error" role="alert">{error}</p>}
        </div>
    );
}
