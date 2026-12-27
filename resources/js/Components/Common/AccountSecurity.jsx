import React, { useState } from 'react';
import { useForm, router } from '@inertiajs/react';
import ModalRow from '@/Components/Common/ModalRow';
import TfeModal from '@/Components/Common/TfeModal';
import { startRegistration } from '@simplewebauthn/browser';
import { AdminRecordTable } from '@okjt/dashboard';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import { EmptyRecords, Figures, Pill } from '@/Components/Common/RecordsPage';
import StatusDialog from '@/Components/Common/StatusDialog';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import { formatDate, formatNumber } from '@/lib/utils';

/**
 * AccountSecurity: the ONE account-security page, for every role (Sprint 53).
 * The role pages are ten-line wrappers that hand it their route names; the
 * `webauthn.*` passkey routes are the same for everyone, so they are used
 * directly. Never fork it per role: the partner copy that did ended up with
 * buttons wired to routes that do not exist.
 *
 * @param {Object}  routes        Route NAMES for this role's security actions.
 * @param {Array}   breadcrumbs   the kit hero's; an href is a PATH
 * @param {Object}  stats         SecurityService's counters over every sign-in
 *                                (loginHistory is only the latest ten).
 */
export default function AccountSecurity({
    routes: routeNames,
    breadcrumbs = [{ label: 'Security' }],
    security_settings: securitySettings = {},
    loginHistory = [],
    passkeys = [],
    stats = {},
}) {
    const passwordForm = useForm({ current_password: '', password: '', password_confirmation: '' });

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
        passwordForm.post(route(routeNames.password), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                passwordForm.reset();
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

    const signIn = () => (
        <>
            <ModalRow title="Two-factor sign-in" desc="Ask for a code from your phone as well as your password.">
                <button
                    type="button"
                    className={`toggle-switch ${twoFactorOn ? 'active' : ''}`}
                    onClick={toggle2FA}
                    aria-pressed={twoFactorOn}
                    aria-label="Toggle two-factor authentication"
                />
            </ModalRow>
            {twoFactorOn && routeNames.recoveryCodes && (
                <ModalRow
                    title="Recovery codes"
                    desc={codesLeft > 0
                        ? `${codesLeft} left. Each one signs you in once if you lose your phone.`
                        : 'You have none. Make some now, or losing your phone locks you out.'}
                >
                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => openCodesDialog()}>
                        <i className="fas fa-life-ring" aria-hidden="true" /> New codes
                    </button>
                </ModalRow>
            )}
            {routeNames.notifications && (
                <ModalRow title="Sign-in alerts" desc="Tell you when somebody signs in to your account.">
                    <button
                        type="button"
                        className={`toggle-switch ${securitySettings.login_notifications ? 'active' : ''}`}
                        onClick={toggleLoginNotifications}
                        aria-pressed={!!securitySettings.login_notifications}
                        aria-label="Toggle login notifications"
                    />
                </ModalRow>
            )}

            <div className="dash-group">
                <DashboardSection title="Passkeys" note="Your fingerprint, face or screen lock instead of a password">
                    {passkeys.length > 0 ? passkeys.map((passkey, idx) => (
                        <div key={passkey.id} className="passkey-row">
                            <div className="d-flex align-items-center gap-3">
                                <div className="passkey-row__glyph"><i className="fas fa-key" aria-hidden="true" /></div>
                                <div>
                                    <div className="text-white fw-bold">{passkey.alias || `Passkey ${idx + 1}`}</div>
                                    <div className="text-white-50 small">Added {formatDate(passkey.created_at) || 'on an unknown date'}</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="tfe-btn tfe-btn--icon tfe-btn--sm"
                                onClick={() => setPasskeyToDelete(passkey.id)}
                                aria-label="Remove passkey"
                            >
                                <i className="fas fa-trash-alt" aria-hidden="true" />
                            </button>
                        </div>
                    )) : <p className="tfe-form-help">You have none yet.</p>}
                    <button type="button" className="tfe-btn mt-3" onClick={registerPasskey} disabled={isRegisteringPasskey}>
                        <i className={isRegisteringPasskey ? 'fas fa-spinner fa-spin' : 'fas fa-plus'} aria-hidden="true" />
                        {isRegisteringPasskey ? 'Registering…' : 'Register new passkey'}
                    </button>
                </DashboardSection>
            </div>
        </>
    );

    const PASSWORD_FIELDS = [
        { name: 'current_password', label: 'Current password', type: 'password', autoComplete: 'current-password', required: true, wide: true },
        // What the server enforces (SecurityService), said before it refuses.
        { name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', required: true, help: 'At least 8 characters, with upper and lower case and a number.' },
        { name: 'password_confirmation', label: 'New password again', type: 'password', autoComplete: 'new-password', required: true },
    ];

    return (
        <>
            <DashboardPage
                hero={{ title: 'Security', subtitle: 'How you sign in, and who has.', breadcrumbs }}
                summary={<Figures items={[
                    { label: 'Two-factor', value: twoFactorOn ? 'On' : 'Off' },
                    { label: 'Passkeys', value: formatNumber(passkeys.length) },
                    { label: 'Failed sign-ins', value: formatNumber(stats.failed_logins ?? 0), hint: `of ${formatNumber(stats.login_count ?? loginHistory.length)} in all` },
                ]} />}
                sectionsTitle="Security"
                sections={[
                    { id: 'sign-in', label: 'Signing in', icon: 'fa-lock', description: 'Two-factor, alerts and passkeys.', render: signIn },
                    {
                        id: 'password',
                        label: 'Password',
                        icon: 'fa-key',
                        description: `Last changed: ${securitySettings.last_password_change || 'never'}.`,
                        render: () => (
                            <form id="password-form" onSubmit={handlePasswordChange}>
                                <FieldGrid form={passwordForm} fields={PASSWORD_FIELDS} prefix="security" />
                            </form>
                        ),
                        footer: <SaveBar form="password-form" processing={passwordForm.processing} dirty={passwordForm.isDirty} label="Change password" />,
                    },
                    {
                        id: 'history',
                        label: 'Sign-in history',
                        icon: 'fa-clock-rotate-left',
                        description: 'The latest attempts, newest first.',
                        flush: true,
                        render: () => (
                            <AdminRecordTable
                                label="Sign-in history"
                                rows={loginHistory.map((l, i) => ({ ...l, id: l.id ?? i }))}
                                details={false}
                                columns={[
                                    { id: 'when', label: 'When', primary: true, render: (l) => l.created_at },
                                    { id: 'address', label: 'Address', width: '14rem', render: (l) => l.ip_address },
                                    { id: 'result', label: 'Result', width: '8rem', phone: true, render: (l) => <Pill tone={l.successful === false ? 'rejected' : 'approved'}>{l.successful === false ? 'Failed' : 'Signed in'}</Pill> },
                                ]}
                                empty={<EmptyRecords icon="fa-clock-rotate-left" title="No sign-ins recorded yet" />}
                            />
                        ),
                    },
                ]}
            />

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
                tabs={[{ id: 'disable', label: 'Turn off', icon: 'fas fa-shield-alt' }]}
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
        </>
    );
}
