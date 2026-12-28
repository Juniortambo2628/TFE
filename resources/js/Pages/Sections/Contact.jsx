import React from 'react';
import { router, usePage } from '@inertiajs/react';
import { ContactForm, FaqSection, PillLink, SectionHeading } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import { CARD, Cards, Section } from '@/Components/Public/Blocks';
import { PLANNER_PATH } from '@/lib/siteKit';

/** The kit's form, sent to TFE's own `contact.store`, which answers with a redirect and a flash message. */
const send = (subjects) => ({ topic, ...data }) => new Promise((resolve, reject) => {
    router.post(route('contact.store'), { ...data, subject: topic || subjects[subjects.length - 1] }, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: (page) => resolve({ message: page.props.flash?.success }),
        onError: (errors) => reject({ errors }),
        // Not a page of ours (too many messages, a server error): the form says so itself.
        onInvalid: (e) => { e.preventDefault(); reject({ status: e.detail.response?.status }); },
        onException: () => reject({}),
    });
});

/** /contact: the message form, quicker routes for what most people write about, and the questions. Words: `pages.contact`. */
export default function Contact({ hero, landing }) {
    const copy = usePage().props.v2Pages.contact;

    return (
        <PublicPage
            title="Contact"
            hero={{
                crumbs: [{ label: 'Contact' }], eyebrow: hero.eyebrow, title: hero.title, lead: hero.tagline, background: hero.background,
                actions: <PillLink to="#message" variant="light" size="lg" arrow>{copy.form.submit}</PillLink>,
            }}
            sections={copy.sections}
            closing={{ copy: copy.closing, primary: PLANNER_PATH, secondary: '#message' }}
        >
            <Section id="message">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                    <SectionHeading align="left" eyebrow={copy.form.eyebrow} title={copy.form.title} text={copy.form.text} className="lg:col-span-5" />
                    <div className={`${CARD} p-6 sm:p-8 lg:col-span-7`}>
                        <ContactForm submit={send(copy.form.subjects)} subject={false} topics={copy.form.subjects} labels={{ topic: 'What it is about', send: copy.form.submit }} />
                    </div>
                </div>
            </Section>
            <Section id="routes" eyebrow={copy.routes.eyebrow} title={copy.routes.title}>
                <Cards items={copy.routes.items} />
            </Section>
            <FaqSection id="faq" eyebrow={landing.faq.eyebrow} title={landing.faq.title} items={landing.faq.items} />
        </PublicPage>
    );
}
