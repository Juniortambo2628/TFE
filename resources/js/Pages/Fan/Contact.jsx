import React from 'react';
import { useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid } from '@/Components/Common/FormFields';

const FORM = 'support-form';

const SUBJECTS = [
    { value: '', label: 'Pick a subject' },
    { value: 'booking', label: 'A booking' },
    { value: 'payment', label: 'A payment' },
    { value: 'technical', label: 'Something is not working' },
    { value: 'general', label: 'A question' },
    { value: 'feedback', label: 'Feedback' },
];

const FAQS = [
    { q: 'How do I pay for my booking?', a: 'Open the booking from Journey and press Pay. You see the ways to pay that are open for that booking, or a link to the partner’s own checkout.' },
    { q: 'Can I change a booking after paying?', a: 'Write to the travel partner from the booking’s page. They tell you what can change and what it costs.' },
    { q: 'What if I need to cancel?', a: 'The travel partner’s own terms apply. Contact them first, and write to us if you cannot reach them.' },
    { q: 'How do I change my details?', a: 'Your name, photo and team are under Profile. Your password and sign-in are under Security.' },
];

/** Write to TFE, or read the common answers. */
export default function Contact() {
    const form = useForm({ subject: '', message: '' });
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.contact.store'), { preserveScroll: true, onSuccess: () => form.reset() });
    };
    return (
        <FanLayout title="Contact support">
            <DashboardPage
                hero={{ title: 'Contact support', subtitle: 'Ask us anything about your trip or your account.', breadcrumbs: [{ label: 'Contact support' }] }}
                sectionsTitle="Help"
                sections={[
                    {
                        id: 'message',
                        label: 'Send a message',
                        icon: 'fa-paper-plane',
                        description: 'We reply to the email on your account.',
                        render: () => (
                            <form id={FORM} onSubmit={send}>
                                <FieldGrid form={form} prefix="support" fields={[
                                    { name: 'subject', label: 'Subject', type: 'select', options: SUBJECTS, required: true, wide: true },
                                    { name: 'message', label: 'Message', type: 'textarea', rows: 8, maxLength: 4000, required: true, wide: true },
                                ]} />
                            </form>
                        ),
                        footer: (
                            <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={form.processing || !form.data.subject || !form.data.message.trim()}>
                                {form.processing ? 'Sending…' : 'Send message'}
                            </button>
                        ),
                    },
                    {
                        id: 'answers',
                        label: 'Common questions',
                        icon: 'fa-circle-question',
                        render: () => (
                            <div className="dash-faq">
                                {FAQS.map((f) => (
                                    <details key={f.q}>
                                        <summary>{f.q}</summary>
                                        <p>{f.a}</p>
                                    </details>
                                ))}
                            </div>
                        ),
                    },
                ]}
            />
        </FanLayout>
    );
}
