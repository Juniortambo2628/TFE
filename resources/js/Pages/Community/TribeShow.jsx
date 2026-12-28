import React from 'react';
import { usePage } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { PillLink } from '@okjt/site';
import PublicPage from '@/Layouts/PublicPage';
import { CARD, Section, to } from '@/Components/Public/Blocks';
import { PLANNER_PATH } from '@/lib/siteKit';

/**
 * /tribes/{slug}: what a tribe is and how big, never its posts or members.
 * Joining signs the visitor up and lands them on the tribe's fan page, where
 * its privacy rules decide.
 */
export default function TribeShow({ tribe }) {
    const { v2Pages, publicImages } = usePage().props;
    const isPrivate = tribe.privacy === 'private';
    const join = to('community.tribes.join', tribe.slug);

    return (
        <PublicPage
            title={tribe.name}
            hero={{
                crumbs: [{ label: 'Tribes', href: route('community.tribes') }, { label: tribe.name }],
                eyebrow: isPrivate ? 'Tribe · join by request' : 'Tribe · open to all',
                title: tribe.name,
                lead: tribe.excerpt,
                background: tribe.banner || publicImages?.tribes || '/assets/img/backdrops/argentina-fans.jpg',
                stats: [
                    { value: tribe.member_count, label: tribe.member_count === 1 ? 'member' : 'members' },
                    { value: tribe.posts_count, label: tribe.posts_count === 1 ? 'discussion' : 'discussions' },
                ],
                actions: <PillLink to={join} variant="light" size="lg" arrow>{isPrivate ? 'Sign up to request to join' : 'Sign up to join'}</PillLink>,
            }}
            closing={{ copy: v2Pages.tribes.closing, primary: to('register'), secondary: PLANNER_PATH }}
        >
            <Section id="about" eyebrow="About this tribe" title={tribe.name}>
                {/* Fan-authored: text, never HTML. */}
                {tribe.description && <p className="mb-10 max-w-3xl whitespace-pre-line text-lg leading-relaxed text-body">{tribe.description}</p>}
                <div className={`${CARD} flex flex-wrap items-center gap-6 p-6 sm:p-8`}>
                    <Lock className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
                    <div className="min-w-0 flex-1 basis-60">
                        <strong className="text-ink">Posts and members are for members.</strong>
                        <p className="mt-1 text-sm text-soft">{isPrivate ? 'Create a free account and ask to join. A tribe admin approves requests.' : 'Create a free account and you are in straight away.'}</p>
                    </div>
                    <PillLink to={join}>{isPrivate ? 'Request to join' : 'Join tribe'}</PillLink>
                </div>
            </Section>
        </PublicPage>
    );
}
