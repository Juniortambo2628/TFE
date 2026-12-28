import { Link } from '@inertiajs/react';
import { ResetPasswordPage } from '@okjt/dashboard';
import { KitAuth, authLayout } from '@/Layouts/AuthLayout';

const Layout = authLayout({
    head: 'Reset Password',
    showcase: {
        headline: 'Almost there.',
        line: "Pick a new password and you're back in the game.",
    },
});

/** Where the emailed link lands. The server sends them on to sign in. */
export default function ResetPassword({ token, email }) {
    return (
        <KitAuth>
            <ResetPasswordPage
                layout={Layout}
                token={token}
                email={email || ''}
                title="Set a new password"
                footer={<Link href={route('login')} className="tfe-auth-link">Back to sign in</Link>}
            />
        </KitAuth>
    );
}
