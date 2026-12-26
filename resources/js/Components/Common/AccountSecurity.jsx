import React, { useState } from 'react';
import { useForm, router, usePage } from '@inertiajs/react';
import ModalRow from '@/Components/Common/ModalRow';
import TfeModal from '@/Components/Common/TfeModal';
import { startRegistration } from '@simplewebauthn/browser';
import DashboardHero from '@/Components/Common/DashboardHero';
import SplitEditorLayout from '@/Components/Common/SplitEditorLayout';
import IdentityPreview from '@/Components/Common/IdentityPreview';
import StatusDialog from '@/Components/Common/StatusDialog';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { formatDate } from '@/lib/utils';

/**
 * AccountSecurity — the ONE account-security surface, for every role
 * (Sprint 53).
 *
 * There used to be a page per role. They shared a backend (one
 * `SecurityService`, one set of `security.*` actions) but nothing else: the
 * fan page had the real WebAuthn registration flow, confirmation dialogs and
 * primitives, while the partner page was a hand-rolled copy on
 * `partner-passkey-btn-*` classes, browser `confirm()` prompts, a password
 * form that posted to the PROFILE endpoint, and buttons wired to
 * `partner.security.2fa.enable` / `partner.passkeys.*` route names that do not
 * exist — every one of them threw the moment it was clicked.
 *
 * So the page is a component now, and the role pages are ten-line wrappers
 * that hand it their own route names. Passkeys are the exception: the
 * `webauthn.*` routes are global and identical for everyone, so they are
 * referenced directly rather than passed in.
 *
 * Sprint 56 gave it the same pass as the three profile pages:
 *
 *  - the password form moved out of the "Security preferences" card into its
 *    own, instead of unfolding between the toggles, and states the rule the
 *    server enforces before it rejects you;
 *  - the preview pane reads the `stats` the service has always sent. "Recent
 *    logins" was `loginHistory.length` — the ten rows the page fetched — so
 *    an account with 400 sign-ins reported 10, and failed attempts were
 *    counted server-side and shown nowhere;
 *  - the 2FA dialog no longer wears `admin-card-dark`, an admin-only class
 *    that left the QR panel shadcn-navy on the fan and partner pages;
 *  - and the passkey button's Bootstrap `spinner-border` (a component class
 *    the dashboards do not load) is a FontAwesome spinner that actually
 *    spins.
 *
 * @param {string}  role          'fan' | 'partner' | 'admin' — drives accent + hero.
 * @param {Object}  routes        Route NAMES for this role's security actions.
 * @param {Array}   breadcrumbs   Passed straight to DashboardHero.
 * @param {Object}  stats         SecurityService counters (logins, failures).
 */
export default function AccountSecurity({
    role = 'fan',
    routes: routeNames,
    breadcrumbs = [{ label: 'Security' }],
    security_settings: securitySettings = {},
    loginHistory = [],
    passkeys = [],
    stats = {},
}) {
    const { auth } = usePage().props;
    const user = auth?.user || {};

    const {
        data: passData,
        setData: setPassData,
        post: passPost,
        processing: passProcessing,
        reset: passReset,
        errors: passErrors,
    } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const [showPassForm, setShowPassForm] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [show2FAModal, setShow2FAModal] = useState(false);
    // Kept here, not read from the flash: a mistyped code answers with an
    // error and no flash, which used to blank the QR code and lose the secret.
    const [setup, setSetup] = useState(null);
    const [setupCode, setSetupCode] = useState('');
    const [setupError, setSetupError] = useState('');
    const [showCodesDialog, setShowCodesDialog] = useState(false);
    const [recoveryCodes, setRecoveryCodes] = useState(null); // shown once, then gone
    const [appCode, setAppCode] = useState('');
    const [appCodeError, setAppCodeError] = useState('');
    const [copied, setCopied] = useState(false);
    const [confirmDisable2FA, setConfirmDisable2FA] = useState(false);
    const [disableCode, setDisableCode] = useState('');
    const [disableError, setDisableError] = useState('');
    const [passkeyToDelete, setPasskeyToDelete] = useState(null);
    const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false);

    const handlePasswordChange = (e) => {
        e.preventDefault();
        passPost(route(routeNames.password), {
            onSuccess: () => {
                passReset();
                setShowPassForm(false);
                setSuccessMessage('Password updated successfully!');
            },
        });
    };

    const toggleLoginNotifications = () => {
        // Not every role exposes this preference; hide rather than 500.
        if (!routeNames.notifications) return;
        router.post(route(routeNames.notifications), {
            login_notifications: !securitySettings.login_notifications,
        }, {
            preserveScroll: true,
            onSuccess: () => setSuccessMessage('Preference updated'),
        });
    };

    const toggle2FA = () => {
        if (securitySettings.two_factor_enabled) {
            setDisableCode('');
            setDisableError('');
            setConfirmDisable2FA(true);
            return;
        }
        router.post(route(routeNames.twoFactor), {}, {
            preserveScroll: true,
            onSuccess: (page) => {
                setSetup(page.props.flash?.two_factor_setup || null);
                setSetupCode('');
                setSetupError('');
                setShow2FAModal(true);
            },
        });
    };

    const handleDisable2FA = (e) => {
        e.preventDefault();
        router.post(route(routeNames.twoFactor), { code: disableCode }, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmDisable2FA(false);
                setSuccessMessage('Two-factor authentication disabled');
            },
            onError: (errs) => setDisableError(errs.disable_code || errs.code || 'That did not work. Please try again.'),
        });
    };

    const confirm2FA = (e) => {
        e.preventDefault();
        router.post(route(routeNames.twoFactorConfirm), {
            code: setupCode,
            secret: setup?.secret,
        }, {
            preserveScroll: true,
            onSuccess: (page) => {
                setShow2FAModal(false);
                setSetup(null);
                openCodesDialog(page.props.flash?.two_factor_recovery_codes);
            },
            onError: (errs) => setSetupError(errs.two_factor_code || errs.code || 'That did not work. Please try again.'),
        });
    };

    const openCodesDialog = (codes = null) => {
        setRecoveryCodes(codes || null);
        setAppCode('');
        setAppCodeError('');
        setCopied(false);
        setShowCodesDialog(true);
    };

    const closeCodesDialog = () => {
        setShowCodesDialog(false);
        setRecoveryCodes(null);
    };

    const makeRecoveryCodes = (e) => {
        e.preventDefault();
        router.post(route(routeNames.recoveryCodes), { code: appCode }, {
            preserveScroll: true,
            onSuccess: (page) => {
                setRecoveryCodes(page.props.flash?.two_factor_recovery_codes || null);
                setAppCodeError('');
            },
            onError: (errs) => setAppCodeError(errs.recovery_code || errs.code || 'That did not work. Please try again.'),
        });
    };

    const copyRecoveryCodes = async () => {
        try {
            await navigator.clipboard.writeText(recoveryCodes.join('\n'));
            setCopied(true);
        } catch {
            // No clipboard here (an old browser, a refused permission): the
            // codes are on screen to write down.
        }
    };

    const registerPasskey = async () => {
        setIsRegisteringPasskey(true);
        try {
            const optionsResponse = await axios.get(route('webauthn.register.options'));
            const attestation = await startRegistration({ optionsJSON: optionsResponse.data });

            router.post(route('webauthn.register'), { name: 'Passkey', credential: attestation }, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsRegisteringPasskey(false);
                    setSuccessMessage('Passkey registered successfully! You can now use it to sign in.');
                },
                onError: () => {
                    setIsRegisteringPasskey(false);
                    setErrorMessage('Registration failed. Your device might not support Passkeys or it was cancelled.');
                },
            });
        } catch (error) {
            console.error('Passkey creation error details:', error);
            setIsRegisteringPasskey(false);

            let message = error.response?.data?.message || error.message || 'Unknown error';

            if (error.name === 'SecurityError') {
                message = 'WebAuthn (Passkeys) requires a secure domain (like localhost or a real domain). IP addresses (like 127.0.0.1) are NOT allowed.';
            }

            const errorName = error.name ? `[${error.name}] ` : '';
            setErrorMessage(`Could not start Passkey registration: ${errorName}${message}. Ensure you are on a secure connection (HTTPS).`);
        }
    };

    const deletePasskey = () => {
        if (!passkeyToDelete) return;
        router.delete(route('webauthn.register.destroy', passkeyToDelete), {
            preserveScroll: true,
            onSuccess: () => {
                setPasskeyToDelete(null);
                setSuccessMessage('Passkey removed successfully');
            },
        });
    };

    const twoFactorOn = !!securitySettings.two_factor_enabled;
    const codesLeft = securitySettings.recovery_codes_left ?? 0;

    return (
        <div className="pb-5">
            <DashboardHero
                role={role}
                title="Account Security"
                subtitle="Manage your password, login methods, and account safety."
                breadcrumbs={breadcrumbs}
            />

            <SplitEditorLayout
                previewTitle="Account standing"
                preview={(
                    <>
                        <IdentityPreview
                            name={user.name}
                            sub={user.email}
                            avatar={user.avatar}
                            badge={twoFactorOn ? 'Two-factor on' : 'Two-factor off'}
                        />
                        <div className="tfe-slab">
                            <div className="tfe-slab__body">
                                <div className="tfe-security-stat">
                                    <span>Two-factor auth</span>
                                    <span className={`tfe-pill ${twoFactorOn ? 'tfe-pill--approved' : 'tfe-pill--pending'}`}>
                                        {twoFactorOn ? 'Enabled' : 'Disabled'}
                                    </span>
                                </div>
                                <div className="tfe-security-stat">
                                    <span>Passkeys</span>
                                    <strong>{passkeys.length}</strong>
                                </div>
                                {/* `stats` comes from SecurityService and
                                    counts every login ever recorded. This
                                    used to read `loginHistory.length`, which
                                    is the ten rows the page fetched — so an
                                    account with 400 sign-ins reported 10, and
                                    failed attempts, which the service also
                                    counts, were never shown at all. */}
                                <div className="tfe-security-stat">
                                    <span>Sign-ins</span>
                                    <strong>{stats.login_count ?? loginHistory.length}</strong>
                                </div>
                                <div className="tfe-security-stat">
                                    <span>Failed attempts</span>
                                    <strong className={stats.failed_logins > 0 ? 'text-danger' : undefined}>
                                        {stats.failed_logins ?? 0}
                                    </strong>
                                </div>
                                <div className="tfe-security-stat">
                                    <span>Password changed</span>
                                    <strong>{securitySettings.last_password_change || 'Never'}</strong>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            >
                <div className="tfe-editor-stack">
                    {/* Security preferences + password */}
                    <section className="tfe-slab">
                        <div className="tfe-slab__header">
                            <h3 className="tfe-slab__title">
                                <i className="fas fa-lock me-2" aria-hidden="true" /> Security preferences
                            </h3>
                        </div>
                        <div className="tfe-slab__body">
                            <div className="tfe-setting-row">
                                <div>
                                    <h4>Two-Factor Authentication</h4>
                                    <p>Add an extra layer of security to your account.</p>
                                </div>
                                <button
                                    type="button"
                                    className={`toggle-switch ${twoFactorOn ? 'active' : ''}`}
                                    onClick={toggle2FA}
                                    aria-pressed={twoFactorOn}
                                    aria-label="Toggle two-factor authentication"
                                />
                            </div>

                            {twoFactorOn && routeNames.recoveryCodes && (
                                <div className="tfe-setting-row">
                                    <div>
                                        <h4>Recovery codes</h4>
                                        <p>
                                            {codesLeft > 0
                                                ? `${codesLeft} left. Each one signs you in once if you lose your phone.`
                                                : 'You have none. Make some now, or losing your phone locks you out.'}
                                        </p>
                                    </div>
                                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => openCodesDialog()}>
                                        <i className="fas fa-life-ring me-2" aria-hidden="true" /> New codes
                                    </button>
                                </div>
                            )}

                            {routeNames.notifications && (
                                <div className="tfe-setting-row">
                                    <div>
                                        <h4>Login Notifications</h4>
                                        <p>Get notified of new login attempts.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className={`toggle-switch ${securitySettings.login_notifications ? 'active' : ''}`}
                                        onClick={toggleLoginNotifications}
                                        aria-pressed={!!securitySettings.login_notifications}
                                        aria-label="Toggle login notifications"
                                    />
                                </div>
                            )}

                        </div>
                    </section>

                    {/* Its own card (Sprint 56). The form used to unfold
                        inside "Security preferences", between the toggles and
                        the card's edge, so a three-field form with its own
                        Cancel/Update row appeared in the middle of a list of
                        switches. A password change is its own task. */}
                    <section className="tfe-slab">
                        <div className="tfe-slab__header">
                            <h3 className="tfe-slab__title">
                                <i className="fas fa-key me-2" aria-hidden="true" /> Password
                            </h3>
                            <span className="tfe-slab__title-sub">
                                Last changed {securitySettings.last_password_change || 'never'}
                            </span>
                        </div>
                        <div className="tfe-slab__body">
                            {showPassForm ? (
                                <form onSubmit={handlePasswordChange}>
                                    <div className="tfe-form-field">
                                        <label className="tfe-form-label" htmlFor="current-password">Current password</label>
                                        <input
                                            id="current-password"
                                            type="password"
                                            className="tfe-input"
                                            autoComplete="current-password"
                                            value={passData.current_password}
                                            onChange={(e) => setPassData('current_password', e.target.value)}
                                            required
                                        />
                                        {passErrors.current_password && <div className="tfe-form-error">{passErrors.current_password}</div>}
                                    </div>
                                    <div className="tfe-form-grid tfe-form-grid--2">
                                        <div className="tfe-form-field">
                                            <label className="tfe-form-label" htmlFor="new-password">New password</label>
                                            <input
                                                id="new-password"
                                                type="password"
                                                className="tfe-input"
                                                autoComplete="new-password"
                                                value={passData.password}
                                                onChange={(e) => setPassData('password', e.target.value)}
                                                required
                                            />
                                            {passErrors.password && <div className="tfe-form-error">{passErrors.password}</div>}
                                        </div>
                                        <div className="tfe-form-field">
                                            <label className="tfe-form-label" htmlFor="confirm-password">Confirm new password</label>
                                            <input
                                                id="confirm-password"
                                                type="password"
                                                className="tfe-input"
                                                autoComplete="new-password"
                                                value={passData.password_confirmation}
                                                onChange={(e) => setPassData('password_confirmation', e.target.value)}
                                                required
                                            />
                                        </div>
                                    </div>
                                    {/* What the server actually enforces
                                        (SecurityService: min 8, mixed case,
                                        a number), said before it rejects you
                                        rather than after. */}
                                    <p className="tfe-form-help mt-2">
                                        At least 8 characters, with upper and lower case and a number.
                                    </p>
                                    <div className="tfe-form-actions">
                                        <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setShowPassForm(false)}>
                                            Cancel
                                        </button>
                                        <button type="submit" className="tfe-btn tfe-btn--filled tfe-btn--sm" disabled={passProcessing}>
                                            {passProcessing ? 'Updating…' : 'Update password'}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="tfe-setting-row">
                                    <div>
                                        <h4>Change your password</h4>
                                        <p>You will need your current password to set a new one.</p>
                                    </div>
                                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => setShowPassForm(true)}>
                                        <i className="fas fa-key me-2" aria-hidden="true" /> Change password
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Passkeys */}
                    <section className="tfe-slab">
                        <div className="tfe-slab__header">
                            <h3 className="tfe-slab__title">
                                <i className="fas fa-fingerprint me-2" aria-hidden="true" /> Passkeys &amp; biometrics
                            </h3>
                        </div>
                        <div className="tfe-slab__body">
                            <p className="tfe-form-help mb-3">
                                Use your fingerprint, face, or screen lock to sign in securely without a password.
                            </p>

                            {passkeys.length > 0 ? (
                                <div className="mb-3">
                                    {passkeys.map((passkey, idx) => (
                                        <div key={passkey.id} className="passkey-row">
                                            <div className="d-flex align-items-center gap-3">
                                                <div className="passkey-row__glyph"><i className="fas fa-key" /></div>
                                                <div>
                                                    <div className="text-white fw-bold">{passkey.alias || `Passkey ${idx + 1}`}</div>
                                                    <div className="text-white-50 small">Added: {formatDate(passkey.created_at) || 'Unknown date'}</div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="tfe-btn tfe-btn--icon tfe-btn--sm"
                                                onClick={() => setPasskeyToDelete(passkey.id)}
                                                aria-label="Remove passkey"
                                            >
                                                <i className="fas fa-trash-alt" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="tfe-empty tfe-empty--inline">
                                    <div className="tfe-empty__icon"><i className="fas fa-fingerprint" /></div>
                                    <div className="tfe-empty__title">No passkeys registered yet</div>
                                    <div className="tfe-empty__body">Secure your account with biometrics.</div>
                                </div>
                            )}

                            <button
                                type="button"
                                className="tfe-btn w-100 justify-content-center"
                                onClick={registerPasskey}
                                disabled={isRegisteringPasskey}
                            >
                                {/* `spinner-border` is a Bootstrap COMPONENT
                                    class. Dashboards load Bootstrap's
                                    utilities + grid only (Sprint 32), so it
                                    rendered nothing at all — the button just
                                    said "Registering…" with a blank space
                                    where the spinner should be. */}
                                {isRegisteringPasskey
                                    ? <><i className="fas fa-spinner fa-spin" aria-hidden="true" /> Registering…</>
                                    : <><i className="fas fa-plus" /> Register new passkey</>}
                            </button>
                        </div>
                    </section>

                    {/* Login history */}
                    <section className="tfe-slab">
                        <div className="tfe-slab__header">
                            <h3 className="tfe-slab__title">
                                <i className="fas fa-history me-2" aria-hidden="true" /> Login history
                            </h3>
                        </div>
                        <div className="tfe-slab__body">
                            {loginHistory.length > 0 ? loginHistory.map((login, idx) => (
                                <div key={login.id ?? idx} className="login-row">
                                    <div className="d-flex align-items-center gap-3">
                                        <div className="login-row__glyph"><i className="fas fa-globe" /></div>
                                        <div>
                                            <div className="text-white fw-medium">{login.ip_address}</div>
                                            <div className="text-white-50 small">{login.created_at}</div>
                                        </div>
                                    </div>
                                    <span className={`tfe-pill ${login.successful === false ? 'tfe-pill--rejected' : 'tfe-pill--approved'}`}>
                                        {login.successful === false ? 'Failed' : 'Success'}
                                    </span>
                                </div>
                            )) : (
                                <div className="tfe-empty tfe-empty--inline">
                                    <div className="tfe-empty__body">No login history available.</div>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </SplitEditorLayout>

            {/* 2FA setup — on the unified dialog like everything else. It was
                the last shadcn Dialog on this page, and the reason its panel
                kept needing per-role colour patching. */}
            <TfeModal
                open={show2FAModal}
                onClose={() => setShow2FAModal(false)}
                size="sm"
                label="Security"
                title="Two-factor authentication"
                tabs={[{ id: 'setup', label: 'Set up', icon: 'fas fa-qrcode' }]}
                heading="Scan the QR code"
                subheading="Use an authenticator app such as Google Authenticator or Authy."
                footer={(
                    <>
                        <button type="button" className="tfe-btn" onClick={() => setShow2FAModal(false)}>
                            Cancel
                        </button>
                        <button type="submit" form="twofa-form" className="tfe-btn tfe-btn--filled">
                            Confirm &amp; Enable
                        </button>
                    </>
                )}
            >
                <div className="twofa-modal">
                    {setup?.qr_code && (
                        <div
                            className="twofa-modal__qr"
                            dangerouslySetInnerHTML={{ __html: setup.qr_code }}
                        />
                    )}

                    <form id="twofa-form" onSubmit={confirm2FA}>
                        <ModalRow
                            title="Verification code"
                            desc="Enter the 6-digit code your app is showing."
                            htmlFor="twofa-code"
                            stacked
                        >
                            <input
                                id="twofa-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                className="tfe-input twofa-modal__code"
                                placeholder="000000"
                                maxLength="6"
                                value={setupCode}
                                onChange={(e) => setSetupCode(e.target.value)}
                                required
                                data-autofocus
                                aria-describedby={setupError ? 'twofa-error' : undefined}
                            />
                            {setupError && <div id="twofa-error" role="alert" className="tfe-form-error">{setupError}</div>}
                        </ModalRow>
                    </form>
                </div>
            </TfeModal>

            {/* Recovery codes: ask for the app's current code, then show the
                new ones once. Opens on the codes right after 2FA is set up. */}
            <TfeModal
                open={showCodesDialog}
                onClose={closeCodesDialog}
                closeOnBackdrop={!recoveryCodes}
                size="sm"
                label="Security"
                title="Recovery codes"
                tabs={[{ id: 'codes', label: 'Recovery codes', icon: 'fas fa-life-ring' }]}
                heading={recoveryCodes ? 'Save these codes now' : 'Make new recovery codes'}
                subheading={recoveryCodes
                    ? 'They are shown only once. Keep them somewhere other than your phone; each works one time.'
                    : 'Your old codes stop working.'}
                footer={recoveryCodes ? (
                    <>
                        <button key="copy" type="button" className="tfe-btn" onClick={copyRecoveryCodes}>
                            <i className={`fas ${copied ? 'fa-check' : 'fa-copy'} me-2`} aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}
                        </button>
                        <button key="saved" type="button" className="tfe-btn tfe-btn--filled" onClick={closeCodesDialog}>
                            I have saved them
                        </button>
                    </>
                ) : (
                    <>
                        <button key="cancel" type="button" className="tfe-btn" onClick={closeCodesDialog}>
                            Cancel
                        </button>
                        <button key="make" type="submit" form="recovery-codes-form" className="tfe-btn tfe-btn--filled">
                            Make new codes
                        </button>
                    </>
                )}
            >
                {recoveryCodes ? (
                    <ul className="recovery-codes" translate="no">
                        {recoveryCodes.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                ) : (
                    <form id="recovery-codes-form" onSubmit={makeRecoveryCodes}>
                        <ModalRow
                            title="Verification code"
                            desc="Enter the 6-digit code your app is showing."
                            htmlFor="recovery-app-code"
                            stacked
                        >
                            <input
                                id="recovery-app-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                className="tfe-input twofa-modal__code"
                                placeholder="000000"
                                maxLength="6"
                                value={appCode}
                                onChange={(e) => setAppCode(e.target.value)}
                                required
                                data-autofocus
                                aria-describedby={appCodeError ? 'recovery-error' : undefined}
                            />
                            {appCodeError && <div id="recovery-error" role="alert" className="tfe-form-error">{appCodeError}</div>}
                        </ModalRow>
                    </form>
                )}
            </TfeModal>

            <StatusDialog
                open={!!successMessage || !!errorMessage}
                onOpenChange={(open) => { if (!open) { setSuccessMessage(''); setErrorMessage(''); } }}
                type={successMessage ? 'success' : 'error'}
                title={successMessage ? 'Everything Set!' : 'Oops!'}
                message={successMessage || errorMessage}
                onButtonClick={() => { setSuccessMessage(''); setErrorMessage(''); }}
            />

            {/* Turning it off asks for a code, so an open session is not
                enough to take the second factor off the account. */}
            <TfeModal
                open={confirmDisable2FA}
                onClose={() => setConfirmDisable2FA(false)}
                closeOnBackdrop={false}
                fit
                size="sm"
                label="Security"
                title="Turn off two-factor"
                tabs={[{ id: 'disable', label: 'Turn off', icon: 'fas fa-shield-halved' }]}
                heading="Turn off two-factor?"
                subheading="Your account will be less secure: a password or passkey alone will sign you in."
                footer={(
                    <>
                        <button type="button" className="tfe-btn" onClick={() => setConfirmDisable2FA(false)}>
                            Cancel
                        </button>
                        <button type="submit" form="disable-2fa-form" className="tfe-btn tfe-btn--filled">
                            Turn off
                        </button>
                    </>
                )}
            >
                <form id="disable-2fa-form" onSubmit={handleDisable2FA}>
                    <ModalRow
                        title="Your code"
                        desc="The 6-digit code your app is showing, or one of your recovery codes."
                        htmlFor="disable-2fa-code"
                        stacked
                    >
                        <input
                            id="disable-2fa-code"
                            type="text"
                            autoComplete="one-time-code"
                            className="tfe-input"
                            maxLength="40"
                            value={disableCode}
                            onChange={(e) => setDisableCode(e.target.value)}
                            required
                            data-autofocus
                            aria-describedby={disableError ? 'disable-2fa-error' : undefined}
                        />
                        {disableError && <div id="disable-2fa-error" role="alert" className="tfe-form-error">{disableError}</div>}
                    </ModalRow>
                </form>
            </TfeModal>

            <ConfirmationDialog
                open={!!passkeyToDelete}
                onOpenChange={(open) => !open && setPasskeyToDelete(null)}
                title="Remove Passkey?"
                description="Are you sure you want to remove this passkey?"
                onConfirm={deletePasskey}
                confirmText="Remove"
                variant="destructive"
            />
        </div>
    );
}
