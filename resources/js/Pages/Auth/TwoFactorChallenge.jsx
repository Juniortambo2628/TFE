import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';

export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        code: '',
        recovery_code: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('login.two-factor'));
    };

    // Only the field on screen may be sent.
    const switchTo = (recovery) => {
        reset();
        clearErrors();
        setUseRecovery(recovery);
    };

    return (
        <AuthLayout
            head="Two-Factor Confirmation"
            title="Security check"
            subtitle={useRecovery
                ? 'Enter one of the recovery codes you saved when you turned on two-factor authentication.'
                : 'Enter the authentication code from your app to confirm access to your account.'}
            backHref={route('index')}
            heroHeadline="Keeping your account safe."
            heroTagline="Two-factor authentication adds an extra shield to your matchday plans."
        >
            <form onSubmit={submit}>
                {useRecovery ? (
                    <div className="tfe-auth__field" key="recovery">
                        <label className="tfe-form-label" htmlFor="recovery_code">
                            <i className="fas fa-life-ring" aria-hidden="true"></i> Recovery code
                        </label>
                        <input
                            id="recovery_code"
                            type="text"
                            name="recovery_code"
                            value={data.recovery_code}
                            className="tfe-input text-center"
                            placeholder="xxxxx-xxxxx"
                            style={{ letterSpacing: '3px', fontWeight: 'bold', fontSize: '1.2rem' }}
                            maxLength="40"
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck="false"
                            autoFocus
                            required
                            onChange={(e) => setData('recovery_code', e.target.value)}
                        />
                        {errors.recovery_code && <div className="tfe-form-error" role="alert">{errors.recovery_code}</div>}
                        {errors.code && <div className="tfe-form-error" role="alert">{errors.code}</div>}
                    </div>
                ) : (
                    <div className="tfe-auth__field" key="code">
                        <label className="tfe-form-label" htmlFor="code">
                            <i className="fas fa-shield-halved" aria-hidden="true"></i> Verification Code
                        </label>
                        <input
                            id="code"
                            type="text"
                            name="code"
                            value={data.code}
                            className="tfe-input text-center"
                            placeholder="000000"
                            style={{ letterSpacing: '10px', fontWeight: 'bold', fontSize: '1.4rem' }}
                            maxLength="6"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            autoFocus
                            required
                            onChange={(e) => setData('code', e.target.value)}
                        />
                        {errors.code && <div className="tfe-form-error" role="alert">{errors.code}</div>}
                    </div>
                )}

                <button type="submit" className="tfe-auth__submit" disabled={processing}>
                    <i className="fas fa-arrow-right-to-bracket" aria-hidden="true"></i> Verify &amp; Log In
                </button>
            </form>

            <button type="button" className="tfe-btn tfe-btn--sm mt-3" onClick={() => switchTo(!useRecovery)}>
                {useRecovery ? 'Use my authenticator app' : 'Lost your phone? Use a recovery code'}
            </button>

            <div className="tfe-auth__alt">
                <Link href={route('login')}>
                    <i className="fas fa-arrow-left me-2" aria-hidden="true"></i> Back to Login
                </Link>
            </div>
        </AuthLayout>
    );
}
