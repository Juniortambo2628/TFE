import { useEffect, useState } from 'react';
import { Link, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import { toast } from 'sonner';
import { AuthCheck, AuthField, AuthSubmit, GoogleButton } from '@okjt/dashboard';
import AgreeToTerms from '@/Components/Auth/AgreeToTerms';
import { AuthNote, StepButtons } from '@/Components/Auth/AuthPieces';
import StepFlow from '@/Components/Common/StepFlow';
import TeamField from '@/Components/Common/TeamField';
import { useTournament } from '@/Context/TournamentContext';
import AuthLayout from '@/Layouts/AuthLayout';

const STEPS = [
    { title: 'Personal Info', icon: 'fas fa-user' },
    { title: 'Team Support', icon: 'fas fa-shield-alt' },
    { title: 'Consent', icon: 'fas fa-file-signature' },
];
const ABOUT_YOU = ['first_name', 'last_name', 'email', 'password'];

const SHOWCASE = {
    headline: 'Your tournament starts here.',
    line: 'Set up your account to save fixtures, build budgets and book your trip.',
    chips: [
        { icon: 'fas fa-users', label: 'Join a tribe' },
        { icon: 'fas fa-wallet', label: 'Plan a budget' },
        { icon: 'fas fa-earth-africa', label: 'Every tournament' },
    ],
};

const DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com'];

/** Whole addresses to offer once someone has typed the @. */
function suggestions(email) {
    const [name, domain, more] = email.split('@');
    if (!name || domain === undefined || more !== undefined) return [];
    return DOMAINS.filter((d) => d.startsWith(domain) && d !== domain).map((d) => `${name}@${d}`);
}

/** Whether an address already has an account, asked once the typing stops. */
function useTaken(email) {
    const [taken, setTaken] = useState(null);
    useEffect(() => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return undefined;
        const timer = setTimeout(() => {
            axios.post(route('check-email'), { email })
                .then(({ data }) => setTaken(data.exists ? email : null))
                // Only a hint: signing up checks it again.
                .catch(() => {});
        }, 500);
        return () => clearTimeout(timer);
    }, [email]);
    return Boolean(taken) && taken === email;
}

export default function Register() {
    // Sent here by the public trip planner: say the estimate is kept, so
    // signing up reads as the next step rather than a detour.
    const fromPlanner = usePage().url.includes('from=planner');
    const { tournament } = useTournament();
    const [step, setStep] = useState(1);
    const { data, setData, post, processing, errors, reset } = useForm({
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        password_confirmation: '',
        team_support: '',
        terms_agreed: false,
        marketing_consent: false,
        community_consent: false, // UI only
        privacy_consent: false,
    });
    const taken = useTaken(data.email);

    const goTo = (next) => {
        setStep(next);
        window.scrollTo(0, 0);
    };
    // They came from the planner to book: the team can wait for the profile page.
    const jump = fromPlanner ? 2 : 1;

    const next = () => {
        if (step === 1) {
            if (ABOUT_YOU.some((name) => !data[name])) {
                toast.warning('Please fill in all required personal fields.');
                return;
            }
            if (data.password !== data.password_confirmation) {
                toast.warning('Passwords do not match.');
                return;
            }
        }
        goTo(step + jump);
    };

    const submit = (e) => {
        e.preventDefault();
        // One button for every step (and Enter): the earlier ones move on.
        if (step < STEPS.length) {
            next();
            return;
        }
        if (!data.terms_agreed || !data.privacy_consent) {
            toast.warning('You must agree to the terms and conditions and privacy policy.');
            return;
        }
        post(route('register'), {
            onSuccess: () => reset('password', 'password_confirmation'),
            onError: (refused) => {
                toast.error('Registration failed. Please check the form for errors.');
                if (ABOUT_YOU.some((name) => refused[name])) goTo(1);
            },
        });
    };

    const field = (name) => ({
        id: name,
        value: data[name],
        onChange: (e) => setData(name, e.target.value),
        error: errors[name],
        required: true,
    });

    return (
        <AuthLayout
            head={`Register - Step ${step}`}
            title="Create your account"
            subtitle="Join the fans planning their tournament with The Football Experience."
            showcase={SHOWCASE}
            footer={(
                <div className="grid gap-2">
                    <p>Already have an account? <Link href={route('login')} className="tfe-auth-link">Sign in here</Link></p>
                    {/* Institutions have their own front door: the questions differ. */}
                    <p>
                        Registering a school, club or community group?{' '}
                        <Link href={route('register.institution')} className="tfe-auth-link">Create an institution account</Link>
                    </p>
                </div>
            )}
        >
            {fromPlanner && (
                <AuthNote icon="fas fa-receipt">
                    Your trip estimate is saved — create an account (or <Link href={route('login')} className="tfe-auth-link">sign in</Link>) and we'll pick up right where you left off.
                </AuthNote>
            )}

            <StepFlow variant="inline" className="mb-6" label={`Step ${step} of ${STEPS.length}`} steps={STEPS} cursor={step} />

            <form onSubmit={submit} className="space-y-4" noValidate>
                {step === 1 && (
                    <>
                        <GoogleButton href={route('social.redirect', 'google')} label="Sign up with Google" />
                        <div className="tfe-auth-or" aria-hidden="true">or register manually</div>
                        <div className="grid grid-cols-2 gap-3">
                            <AuthField {...field('first_name')} label="First name" autoComplete="given-name" />
                            <AuthField {...field('last_name')} label="Last name" autoComplete="family-name" />
                        </div>
                        <div>
                            <AuthField {...field('email')} label="Email" type="email" autoComplete="email" error={errors.email || (taken ? 'Email already taken' : undefined)} />
                            {suggestions(data.email).length > 0 && (
                                <div className="tfe-auth-suggest" role="group" aria-label="Finish the address">
                                    {suggestions(data.email).map((address) => (
                                        <button key={address} type="button" onClick={() => setData('email', address)}>@{address.split('@')[1]}</button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <AuthField {...field('password')} label="Password" type="password" autoComplete="new-password" />
                            <AuthField {...field('password_confirmation')} label="Confirm password" type="password" autoComplete="new-password" />
                        </div>
                    </>
                )}

                {step === 2 && (
                    <TeamField label="Which team will you be supporting? (optional — you can pick later)" value={data.team_support} onChange={(name) => setData('team_support', name)} error={errors.team_support} />
                )}

                {step === 3 && (
                    <div className="space-y-4">
                        <h2 className="tfe-auth-heading">Consent &amp; Terms</h2>
                        <div className="tfe-auth-text">
                            <p>By registering you agree to:</p>
                            <ul>
                                <li>Receive communications about {tournament?.name || 'tournament'} travel packages</li>
                                <li>Participate in our community features and events</li>
                                <li>Share your information with our trusted travel partners</li>
                            </ul>
                        </div>
                        <AgreeToTerms id="terms" checked={data.terms_agreed} error={errors.terms_agreed || errors.privacy_consent}
                            onChange={(on) => setData((d) => ({ ...d, terms_agreed: on, privacy_consent: on }))} />
                        <AuthCheck id="marketing" checked={data.marketing_consent} onChange={(e) => setData('marketing_consent', e.target.checked)}>
                            I would like to receive marketing communications
                        </AuthCheck>
                        <AuthCheck id="community" checked={data.community_consent} onChange={(e) => setData('community_consent', e.target.checked)}>
                            I would like to join the fan community
                        </AuthCheck>
                    </div>
                )}

                <StepButtons>
                    {step > 1 && <button type="button" className="tfe-auth-button" onClick={() => goTo(step - (step === 3 ? jump : 1))}>Back</button>}
                    <AuthSubmit loading={processing}>
                        {step < STEPS.length ? 'Next' : processing ? 'Creating account…' : 'Complete Registration'}
                    </AuthSubmit>
                </StepButtons>
            </form>
        </AuthLayout>
    );
}
