import { Link, useForm } from '@inertiajs/react';
import { AuthField, AuthSubmit } from '@okjt/dashboard';
import { AuthNote } from '@/Components/Auth/AuthPieces';
import PasskeyButton from '@/Components/Auth/PasskeyButton';
import AuthLayout from '@/Layouts/AuthLayout';

const SHOWCASE = {
    headline: 'A quick security check.',
    line: "Confirm it's really you before we open this secure area.",
};

export default function ConfirmPassword({ hasPasskey = false, socialOnly = false }) {
    const { data, setData, post, processing, errors, reset } = useForm({ password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.confirm'), { onFinish: () => reset('password') });
    };

    return (
        <AuthLayout
            head="Confirm Password"
            title="Confirm your password"
            subtitle="This is a secure area of the application. Please confirm your password before continuing."
            showcase={SHOWCASE}
        >
            <form onSubmit={submit} className="space-y-5">
                <AuthField id="password" label="Password" type="password" autoComplete="current-password" autoFocus required
                    value={data.password} onChange={(e) => setData('password', e.target.value)} error={errors.password} />
                <AuthSubmit loading={processing}>Confirm</AuthSubmit>
            </form>

            {/* Someone with no password (Google sign-up, passkey only) proves
                it's them with the passkey they already sign in with. */}
            {hasPasskey && (
                <div className="mt-4">
                    <PasskeyButton options="passkey.confirm.options" verify="passkey.confirm" label="Confirm with a passkey" />
                </div>
            )}

            {socialOnly && !hasPasskey && (
                <AuthNote>
                    Signed up with Google? You have no TFE password to type here —{' '}
                    <Link href={route('fan.security')} className="tfe-auth-link">add a passkey under Security</Link> (it takes a few seconds), then confirm with it.
                </AuthNote>
            )}
        </AuthLayout>
    );
}
