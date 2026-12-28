import { Head, usePage } from '@inertiajs/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { InertiaRouter } from '@okjt/inertia';
import { AuthLayout as KitAuthLayout, AuthProvider } from '@okjt/dashboard';
import { assetPath } from '@/lib/assets';
import { authApi } from '@/lib/authApi';
import '../../css/auth.css';

const CHIPS = [
    { icon: 'fas fa-futbol', label: 'Every fixture' },
    { icon: 'fas fa-plane', label: 'Flights & hotels' },
    { icon: 'fas fa-ticket', label: 'Match tickets' },
];

/** The photo beside the form on a wide screen. */
function Showcase({ headline, line, chips }) {
    const photo = usePage().props.publicImages?.auth || '/assets/img/fan-auth-opt.jpg';

    return (
        <aside className="tfe-auth-aside" aria-hidden="true">
            <img src={assetPath(photo)} alt="" className="tfe-auth-aside__photo" fetchPriority="high" />
            <div className="tfe-auth-aside__words">
                <p className="tfe-auth-aside__headline">{headline}</p>
                <p className="tfe-auth-aside__line">{line}</p>
                <div className="tfe-auth-aside__chips">
                    {chips.map((chip) => (
                        <span key={chip.label}><i className={chip.icon} /> {chip.label}</span>
                    ))}
                </div>
            </div>
        </aside>
    );
}

/**
 * The frame of every sign-in page: the OKJT kit's (a card with the form, and
 * on a wide screen a panel beside it), with TFE's logo and photo.
 *
 *   head              the browser tab's title (the page's own title otherwise)
 *   footer            the links under the form
 *   showcase          { headline, line, chips } on the photo
 *
 * Fields and buttons are the kit's too (AuthField, AuthSubmit, AuthError);
 * what it has not got is in Components/Auth. A page drawn here is listed in
 * lib/shellStyles SITE_KIT_PAGES (and app.blade.php).
 */
function Frame({ head, showcase: { headline, line, chips = CHIPS } = {}, title, children, ...props }) {
    return (
        <>
            <Head title={head || title} />
            <Toaster position="top-center" richColors theme="dark" />
            <KitAuthLayout
                brand={<img src="/assets/img/logo/TFE-logo.png" alt="The Football Experience" className="tfe-auth-logo" />}
                title={title}
                aside={<Showcase headline={headline} line={line} chips={chips} />}
                {...props}
            >
                {children}
            </KitAuthLayout>
        </>
    );
}

export default function AuthLayout(props) {
    return <InertiaRouter><Frame {...props} /></InertiaRouter>;
}

/** The frame for one of the kit's whole pages: `<SignInPage layout={authLayout({ head, showcase })} />`. */
export const authLayout = (options) => function PageLayout(props) {
    return <Frame {...options} {...props} />;
};

const client = new QueryClient();

/** What one of the kit's whole pages needs around it: links, and its sign-in state on TFE's routes. */
export function KitAuth({ children }) {
    return (
        <InertiaRouter>
            <QueryClientProvider client={client}>
                <AuthProvider api={authApi} mode="session" initialUser={null}>{children}</AuthProvider>
            </QueryClientProvider>
        </InertiaRouter>
    );
}
