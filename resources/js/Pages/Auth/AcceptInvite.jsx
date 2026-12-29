import { router } from '@inertiajs/react';
import { AcceptInvitePage } from '@okjt/dashboard';
import { KitAuth, authLayout } from '@/Layouts/AuthLayout';

const Layout = authLayout({
    head: 'Your invitation',
    showcase: {
        headline: 'Welcome to the team.',
        line: 'Choose a password and help run The Football Experience.',
    },
});

const accept = (payload) => window.axios.post(route('admin-invite.accept'), payload).then((r) => r.data.data);

/** Where an invited admin's link lands (AdminTeam\TeamController). They sign in with the new password next. */
export default function AcceptInvite() {
    return (
        <KitAuth>
            <AcceptInvitePage
                layout={Layout}
                accept={accept}
                signInPath="/login"
                subtitle="Choose a password for the admin. You sign in with it next."
                onSignedIn={() => router.visit(route('login'))}
            />
        </KitAuth>
    );
}
