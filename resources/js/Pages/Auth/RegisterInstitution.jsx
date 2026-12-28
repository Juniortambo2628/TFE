import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { AuthCheck, AuthField, AuthSelect, AuthSubmit } from '@okjt/dashboard';
import AgreeToTerms from '@/Components/Auth/AgreeToTerms';
import { StepButtons } from '@/Components/Auth/AuthPieces';
import StepFlow from '@/Components/Common/StepFlow';
import AuthLayout from '@/Layouts/AuthLayout';

const STEPS = [
    { title: 'Institution', icon: 'fas fa-school' },
    { title: 'Appointed official', icon: 'fas fa-user-tie' },
    { title: 'Account', icon: 'fas fa-lock' },
];

/** What each step asks: the page goes back to the first one with a refused answer. */
const ASKED = [
    ['institution_name', 'institution_type', 'registration_number', 'country', 'city'],
    ['first_name', 'last_name', 'official_role', 'contact_phone'],
];

const SHOWCASE = {
    headline: 'Bring the whole group.',
    line: 'Plan, declare and book a group trip in one place — with the partners who handle them.',
    chips: [
        { icon: 'fas fa-school', label: 'Schools & clubs' },
        { icon: 'fas fa-users', label: 'Group travel' },
        { icon: 'fas fa-graduation-cap', label: 'Learning Hub' },
    ],
};

/**
 * Institution sign-up. A separate front door from the fan form because the
 * questions differ: what the institution is, where it is, and who may act for
 * it. Gated steps: nobody can claim authority for an institution they have
 * not named yet.
 */
export default function RegisterInstitution({ institutionTypes = {} }) {
    const [step, setStep] = useState(1);
    const { data, setData, post, processing, errors } = useForm({
        institution_name: '',
        institution_type: 'school',
        registration_number: '',
        country: '',
        city: '',
        address: '',
        first_name: '',
        last_name: '',
        official_role: '',
        contact_phone: '',
        email: '',
        password: '',
        password_confirmation: '',
        authority_confirmed: false,
        terms_agreed: false,
        privacy_consent: false,
    });

    const filled = (...names) => names.every((name) => data[name].trim());
    const ready = [
        filled('institution_name', 'institution_type', 'country'),
        filled('first_name', 'last_name', 'official_role'),
        filled('email', 'password', 'password_confirmation') && data.authority_confirmed && data.terms_agreed && data.privacy_consent,
    ][step - 1];

    const goTo = (next) => {
        setStep(next);
        window.scrollTo(0, 0);
    };

    const submit = (e) => {
        e.preventDefault();
        if (!ready) return;
        // One button for every step (and Enter): the earlier ones move on.
        if (step < STEPS.length) {
            goTo(step + 1);
            return;
        }
        post(route('register.institution'), {
            onError: (refused) => {
                const at = ASKED.findIndex((names) => names.some((name) => refused[name]));
                if (at >= 0) goTo(at + 1);
            },
        });
    };

    const field = (name, id) => ({
        id: `ri-${id}`,
        value: data[name],
        onChange: (e) => setData(name, e.target.value),
        error: errors[name],
    });

    return (
        <AuthLayout
            head="Institution sign-up"
            title="Register your institution"
            subtitle="For schools, universities, academies, clubs and community groups travelling as a group."
            showcase={SHOWCASE}
            footer={(
                <div className="grid gap-2">
                    <p>Already registered? <Link href={route('login')} className="tfe-auth-link">Sign in</Link></p>
                    <p>Travelling on your own? <Link href={route('register')} className="tfe-auth-link">Create a fan account</Link></p>
                </div>
            )}
        >
            <StepFlow variant="inline" className="mb-6" label={`Step ${step} of ${STEPS.length}`} steps={STEPS} cursor={step} />

            <form onSubmit={submit} className="space-y-4">
                {step === 1 && (
                    <>
                        <AuthField {...field('institution_name', 'name')} label="Institution name" placeholder="Nairobi Girls High School" autoFocus />
                        <AuthSelect {...field('institution_type', 'type')} label="What kind of institution?">
                            {Object.entries(institutionTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </AuthSelect>
                        <div className="grid grid-cols-2 gap-3">
                            <AuthField {...field('country', 'country')} label="Country" placeholder="Kenya" />
                            <AuthField {...field('city', 'city')} label="City (optional)" placeholder="Nairobi" />
                        </div>
                        {/* Optional on purpose: a community group may hold none. */}
                        <div>
                            <AuthField {...field('registration_number', 'reg')} label="Registration number (optional)" placeholder="Ministry or authority reference" />
                            <p className="tfe-auth-help">Speeds up verification. Leave blank if you have none.</p>
                        </div>
                    </>
                )}

                {step === 2 && (
                    <>
                        <p className="tfe-auth-text">
                            The person authorised to plan and book on the institution's behalf. They are who a travel
                            partner contacts, and who TFE reaches if there is a question or a dispute later.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <AuthField {...field('first_name', 'first')} label="First name" autoFocus />
                            <AuthField {...field('last_name', 'last')} label="Last name" />
                        </div>
                        <AuthField {...field('official_role', 'role')} label="Their role" placeholder="Deputy Head, Games" />
                        <AuthField {...field('contact_phone', 'phone')} label="Phone (optional)" type="tel" placeholder="+254 20 555 0142" />
                    </>
                )}

                {step === 3 && (
                    <>
                        <div>
                            <AuthField {...field('email', 'email')} label="Institution email" type="email" placeholder="games@school.ac.ke" autoFocus />
                            <p className="tfe-auth-help">
                                The institution's own address, not a personal one: it is what a partner replies to.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <AuthField {...field('password', 'pass')} label="Password" type="password" autoComplete="new-password" />
                            <AuthField {...field('password_confirmation', 'pass2')} label="Confirm password" type="password" autoComplete="new-password" />
                        </div>
                        <AuthCheck id="ri-authority" checked={data.authority_confirmed} onChange={(e) => setData('authority_confirmed', e.target.checked)} error={errors.authority_confirmed}>
                            <strong>I am authorised to act for this institution.</strong>{' '}
                            Group requests from this account are made on its behalf, and TFE verifies it before a group trip is confirmed.
                        </AuthCheck>
                        <AgreeToTerms id="ri-terms" checked={data.terms_agreed} error={errors.terms_agreed || errors.privacy_consent}
                            onChange={(on) => setData((d) => ({ ...d, terms_agreed: on, privacy_consent: on }))} />
                    </>
                )}

                <StepButtons>
                    {step > 1 && <button type="button" className="tfe-auth-button" onClick={() => goTo(step - 1)}>Back</button>}
                    <AuthSubmit loading={processing} disabled={processing || !ready}>
                        {step < STEPS.length ? 'Continue' : processing ? 'Creating…' : 'Create institution account'}
                    </AuthSubmit>
                </StepButtons>
            </form>
        </AuthLayout>
    );
}
