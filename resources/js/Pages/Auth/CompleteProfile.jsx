import { useForm } from '@inertiajs/react';
import { AuthSubmit } from '@okjt/dashboard';
import AgreeToTerms from '@/Components/Auth/AgreeToTerms';
import TeamField from '@/Components/Common/TeamField';
import AuthLayout from '@/Layouts/AuthLayout';

const SHOWCASE = {
    headline: 'Nearly kicked off.',
    line: 'A few last details and your matchday experience is ready.',
};

/**
 * The last step after signing up with Google: the team they support and the
 * terms. Anything a partner needs to know, the partner asks.
 */
export default function CompleteProfile() {
    const { data, setData, post, processing, errors } = useForm({ team_support: '', terms_agreed: false });

    const submit = (e) => {
        e.preventDefault();
        post(route('register.complete.store'));
    };

    return (
        <AuthLayout head="Complete Profile" title="One final step" subtitle="Pick your team and you're on the platform." showcase={SHOWCASE}>
            <form onSubmit={submit} className="space-y-5">
                <TeamField label="Which team will you be supporting?" value={data.team_support} onChange={(name) => setData('team_support', name)} error={errors.team_support} />
                <AgreeToTerms id="terms" checked={data.terms_agreed} onChange={(on) => setData('terms_agreed', on)} error={errors.terms_agreed} />
                <AuthSubmit loading={processing}>{processing ? 'Saving…' : 'Complete Registration'}</AuthSubmit>
            </form>
        </AuthLayout>
    );
}
