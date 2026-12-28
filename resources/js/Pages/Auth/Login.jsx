import { Link } from '@inertiajs/react';
import { GoogleButton, SignInPage } from '@okjt/dashboard';
import PasskeyButton from '@/Components/Auth/PasskeyButton';
import { KitAuth, authLayout } from '@/Layouts/AuthLayout';

const Layout = authLayout({
    head: 'Sign In',
    showcase: {
        headline: 'Welcome back to the terraces.',
        line: 'Your saved fixtures, budgets and trips are ready when you are.',
    },
});

/**
 * What is typed so far. A security key that stores nothing itself is only
 * found by its owner's email.
 * Kit candidate: SignInPage hands these to a `passkey` function.
 */
function typed() {
    const email = document.getElementById('login-email')?.value.trim();
    return {
        query: email ? { email } : {},
        body: { remember: Boolean(document.querySelector('.auth-page form input[type=checkbox]')?.checked) },
    };
}

/** Signing in: the kit's page, with TFE's Google and passkey sign-in. */
export default function Login({ status, canResetPassword }) {
    return (
        <KitAuth>
            <SignInPage
                layout={Layout}
                title="Welcome back"
                subtitle="Sign in to pick up your matchday plan where you left off."
                status={status}
                remember
                idPrefix="login"
                emailAutoComplete="username"
                google={<GoogleButton href={route('social.redirect', 'google')} />}
                passkey={<PasskeyButton options="webauthn.login.options" verify="webauthn.login" label="Sign in with a passkey" extra={typed} />}
                forgotHint={canResetPassword && <Link href={route('password.request')} className="tfe-auth-link">Forgot your password?</Link>}
                footer={<>Don't have an account? <Link href={route('register')} className="tfe-auth-link">Sign up here</Link></>}
            />
        </KitAuth>
    );
}
