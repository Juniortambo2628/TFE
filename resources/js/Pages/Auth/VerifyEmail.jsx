import { Link, useForm } from '@inertiajs/react';
import { AuthError, AuthSubmit } from '@okjt/dashboard';
import { AuthNote } from '@/Components/Auth/AuthPieces';
import AuthLayout from '@/Layouts/AuthLayout';

const SHOWCASE = {
    headline: 'One last step.',
    line: 'Verify your email to unlock your full matchday experience.',
};

export default function VerifyEmail({ status, tripSaved = false }) {
    const { post, processing } = useForm({});

    const submit = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <AuthLayout
            head="Email Verification"
            title="Verify your email"
            subtitle="Thanks for signing up! Please confirm your email by clicking the link we just sent you. Didn't get it? We'll happily send another."
            showcase={SHOWCASE}
            footer={<Link href={route('logout')} method="post" as="button" className="tfe-auth-link">Log out</Link>}
        >
            {status === 'verification-link-sent' && (
                <p className="tfe-auth-note" role="status">A new verification link has been sent to the email address you signed up with.</p>
            )}
            <AuthError>
                {status === 'verification-link-failed'
                    && "We couldn't send the email just now. Please try again in a few minutes — if it keeps happening, contact us and we'll verify your account for you."}
            </AuthError>
            {tripSaved && <AuthNote icon="fas fa-receipt">Your trip is saved. The link in the email brings you straight back to it.</AuthNote>}

            <form onSubmit={submit}>
                <AuthSubmit loading={processing}>Resend verification email</AuthSubmit>
            </form>
        </AuthLayout>
    );
}
