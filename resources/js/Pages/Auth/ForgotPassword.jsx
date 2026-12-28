import { Link } from '@inertiajs/react';
import { ForgotPasswordPage } from '@okjt/dashboard';
import { KitAuth, authLayout } from '@/Layouts/AuthLayout';

const Layout = authLayout({
    head: 'Forgot Password',
    showcase: {
        headline: 'Locked out? It happens.',
        line: "We'll get you back to planning your trip in a couple of clicks.",
    },
});

export default function ForgotPassword() {
    return (
        <KitAuth>
            <ForgotPasswordPage
                layout={Layout}
                title="Reset your password"
                subtitle="Enter your email and we'll send you a secure link to set a new password."
                submitLabel="Send reset link"
                footer={<>Remembered your password? <Link href={route('login')} className="tfe-auth-link">Back to sign in</Link></>}
            />
        </KitAuth>
    );
}
