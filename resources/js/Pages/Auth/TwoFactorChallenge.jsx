import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { AuthError, TwoFactorForm } from '@okjt/dashboard';
import AuthLayout from '@/Layouts/AuthLayout';

const SHOWCASE = {
    headline: 'Keeping your account safe.',
    line: 'Two-factor authentication adds an extra shield to your matchday plans.',
};

export default function TwoFactorChallenge() {
    const [recovery, setRecovery] = useState(false);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({ code: '', recovery_code: '' });
    const field = recovery ? 'recovery_code' : 'code';

    const submit = (e) => {
        e.preventDefault();
        post(route('login.two-factor'));
    };

    // Only the field on screen may be sent.
    const switchTo = (next) => {
        reset();
        clearErrors();
        setRecovery(next);
    };

    return (
        <AuthLayout
            head="Two-Factor Confirmation"
            title="Security check"
            subtitle={recovery
                ? 'Enter one of the recovery codes you saved when you turned on two-factor authentication.'
                : 'Enter the authentication code from your app to confirm access to your account.'}
            showcase={SHOWCASE}
            footer={<Link href={route('login')} className="tfe-auth-link">Back to sign in</Link>}
        >
            <AuthError>{errors.recovery_code || errors.code}</AuthError>
            <TwoFactorForm id={field} code={data[field]} onCode={(code) => setData(field, code)} loading={processing} onSubmit={submit} recovery={recovery} />
            <div className="mt-4 text-center">
                <button type="button" className="tfe-auth-link" onClick={() => switchTo(!recovery)}>
                    {recovery ? 'Use my authenticator app' : 'Lost your phone? Use a recovery code'}
                </button>
            </div>
        </AuthLayout>
    );
}
