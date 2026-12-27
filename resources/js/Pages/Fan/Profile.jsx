import React, { useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import FanLayout from '@/Layouts/FanLayout';
import AvatarCropper from '@/Components/Common/AvatarCropper';
import DashboardPage from '@/Components/Common/DashboardPage';
import { RecordList } from '@/Components/Common/DashboardBlocks';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import IdentityPreview from '@/Components/Common/IdentityPreview';
import PushAlertsCard from '@/Components/Common/PushAlertsCard';
import TeamAvatar from '@/Components/Common/TeamAvatar';
import TeamPickerDialog from '@/Components/Common/TeamPickerDialog';
import TextAlertsCard from '@/Components/Fan/TextAlertsCard';
import { useTournament } from '@/Context/TournamentContext';
import { useTournamentTeams } from '@/Hooks/useTournamentTeams';
import { MEDIA_ACCEPT } from '@/lib/media';
import '../../../css/fan/profile.css';

const FORM = 'fan-profile';

/**
 * UI8's hosted Peeps builder. We LINK to it and never embed it: their licence
 * forbids a builder made from their parts (see CLAUDE.md). The fan makes the
 * character there and uploads an ordinary PNG here.
 */
const PEEPS_BUILDER_URL = 'https://peeps.ui8.net/';

/** A fan's own profile, which they edit here, or another fan's, which they read. */
export default function Profile(props) {
    return props.isOwnProfile === false ? <TheirProfile {...props} /> : <MyProfile {...props} />;
}

/** The nations to pick from, and the flag of one. */
function useTeams() {
    const { assetUrl } = usePage().props;
    const teams = [
        ...useTournamentTeams({ assetUrl }).map((t) => ({ name: t.value, iso: t.iso || '', flag: t.flag, icon: t.flag ? null : 'fas fa-futbol' })),
        { name: 'Other', icon: 'fas fa-globe' },
    ];
    return { teams, flagOf: (name) => teams.find((t) => t.name === name)?.flag || null };
}

// "No photo" arrives as the placeholder's address (or, on old accounts, a 3D
// .glb): both become null, so TeamAvatar draws the initial in the team's ring.
const photoOf = (url) => (url && !url.endsWith('.glb') && !/avatars\/default(-avatar)?\.png/.test(url) ? url : null);

function MyProfile({ profile, socialStats, userTribes = [], userPosts = [], followers = [], followingList = [], textAlerts = null }) {
    const { tournament } = useTournament();
    const { teams, flagOf } = useTeams();
    const [picking, setPicking] = useState(false);
    const [photo, setPhoto] = useState(null);
    const form = useForm({
        _method: 'put',
        name: profile.name || '',
        team_support: profile.team_support || '',
        bio: profile.bio || '',
        cover_image: profile.cover_image || '',
        cover_image_file: null,
        marketing_consent: !!profile.marketing_consent,
        community_consent: !!profile.community_consent,
    });
    const { data, setData, errors } = form;

    const save = (e) => {
        e.preventDefault();
        // The controller reads one `cover_image`: a new file, or the address it has.
        form.transform(({ cover_image_file: file, ...d }) => ({ ...d, cover_image: file || d.cover_image || '' }));
        form.post(route('fan.profile.update'), {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => form.setDefaults(),
        });
    };

    // The picture is its own request: it saves as soon as it is cropped.
    const picture = useForm({ avatar: null });
    const sendPicture = (body) => {
        picture.transform(() => body);
        picture.post(route('fan.profile.avatar.update'), {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setPhoto(null),
            onError: (bad) => toast.error(bad.avatar || 'Your picture could not be saved.'),
        });
    };

    const avatar = (size) => <TeamAvatar src={photoOf(profile.avatar)} name={data.name} team={data.team_support} teamFlag={flagOf(data.team_support)} size={size} />;
    const section = (id, label, icon, description, fields, extra) => ({
        id,
        label,
        icon,
        description,
        render: () => (
            <form id={FORM} onSubmit={save}>
                {extra}
                <FieldGrid form={form} fields={fields} prefix="profile" />
            </form>
        ),
        footer: <SaveBar form={FORM} processing={form.processing} dirty={form.isDirty} />,
    });

    return (
        <FanLayout title="My profile">
            <DashboardPage
                hero={{ title: 'My profile', subtitle: 'Who you are to other fans, and what we may send you.', breadcrumbs: [{ label: 'Profile' }] }}
                toolbar={{ actions: [
                    { id: 'security', label: 'Security', icon: 'fa-shield-alt', href: route('fan.security', {}, false) },
                ] }}
                sectionsTitle="Profile"
                panel={{ content: <Identity name={data.name} team={data.team_support} sub={profile.email} stats={socialStats} portrait={avatar(104)} /> }}
                sections={[
                    {
                        id: 'picture',
                        label: 'Picture',
                        icon: 'fa-camera',
                        description: data.team_support ? `Framed in ${data.team_support}'s colours.` : 'Pick a team under Details to frame it.',
                        render: () => (
                            <>
                                <div className="profile-avatar-editor">
                                    {avatar(96)}
                                    <div className="profile-avatar-editor__actions">
                                        <label className="tfe-btn tfe-btn--sm">
                                            <i className="fas fa-camera" aria-hidden="true" /> Choose photo
                                            <input
                                                type="file"
                                                className="visually-hidden"
                                                accept={MEDIA_ACCEPT.image}
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) setPhoto(file);
                                                    e.target.value = ''; // so the same file can be picked again
                                                }}
                                            />
                                        </label>
                                        <a className="tfe-btn tfe-btn--sm" href={PEEPS_BUILDER_URL} target="_blank" rel="noopener noreferrer">
                                            <i className="fas fa-user-astronaut" aria-hidden="true" /> Make a 3D avatar
                                        </a>
                                        {photoOf(profile.avatar) && (
                                            <button type="button" className="tfe-btn tfe-btn--sm" disabled={picture.processing} onClick={() => sendPicture({ avatar_url: '' })}>
                                                <i className="fas fa-trash-alt" aria-hidden="true" /> Remove
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <p className="dash-note">
                                    Your picture saves as soon as you crop it. To use a character instead, build one on Peeps, download the
                                    PNG + Alpha (transparent) version and choose it here: your team&apos;s colours show through the ring.
                                </p>
                                {picture.errors.avatar && <p className="tfe-form-error">{picture.errors.avatar}</p>}
                            </>
                        ),
                    },
                    section('details', 'Details', 'fa-user', 'What other fans read about you.', [
                        { name: 'name', label: 'Full name', required: true, wide: true, autoComplete: 'name' },
                        { name: 'bio', label: 'About you', type: 'textarea', rows: 4, wide: true, placeholder: 'Tell fans about your journey…' },
                    ], (
                        <>
                            <TeamField team={data.team_support} flag={flagOf(data.team_support)} note={`${tournament?.short_name || 'Tournament'} · frames your picture`} error={errors.team_support} onOpen={() => setPicking(true)} />
                            <p className="dash-note">You sign in as {profile.email}. That cannot be changed here.</p>
                        </>
                    )),
                    section('cover', 'Cover image', 'fa-image', 'The background of your profile.', [
                        {
                            name: 'cover_image_file',
                            label: 'Cover image',
                            type: 'image',
                            wide: true,
                            current: data.cover_image,
                            gallery: true,
                            onPick: (url) => setData((d) => ({ ...d, cover_image: url, cover_image_file: null })),
                            onClear: () => setData((d) => ({ ...d, cover_image: '', cover_image_file: null })),
                        },
                    ]),
                    section('messages', 'What we send', 'fa-envelope-open-text', 'Your bookings and payments always reach you.', [
                        { name: 'marketing_consent', label: 'News, offers and promotions', type: 'check', wide: true },
                        { name: 'community_consent', label: 'Tribe invitations and community events', type: 'check', wide: true },
                    ]),
                    {
                        id: 'alerts',
                        label: 'Alerts',
                        icon: 'fa-bell',
                        description: 'Quotes, payments and holds about to lapse. The bell always has them too.',
                        render: () => <div className="dash-blocks"><PushAlertsCard /><TextAlertsCard contact={textAlerts} /></div>,
                    },
                    ...community({ userTribes, userPosts, followers, followingList, flagOf, mine: true }),
                ]}
            />
            <TeamPickerDialog
                open={picking}
                onClose={() => setPicking(false)}
                teams={teams}
                value={data.team_support}
                onSelect={(name) => setData('team_support', name)}
                title="Who do you support?"
                tournament={tournament?.short_name || ''}
            />
            <AvatarCropper
                open={!!photo}
                file={photo}
                name={data.name}
                team={data.team_support}
                teamFlag={flagOf(data.team_support)}
                onCancel={() => setPhoto(null)}
                onCrop={(avatarFile) => sendPicture({ avatar: avatarFile })}
            />
        </FanLayout>
    );
}

function TheirProfile({ profile, socialStats, isFollowing, userTribes = [], userPosts = [], followers = [], followingList = [] }) {
    const { flagOf } = useTeams();
    const portrait = <TeamAvatar src={photoOf(profile.avatar)} name={profile.name} team={profile.team_support} teamFlag={flagOf(profile.team_support)} size={104} />;
    return (
        <FanLayout title={profile.name}>
            <DashboardPage
                hero={{ title: profile.name, subtitle: profile.team_support ? `Supports ${profile.team_support}` : undefined, breadcrumbs: [{ label: 'Feed', href: route('fan.feed', {}, false) }, { label: profile.name }] }}
                toolbar={{ actions: [
                    { id: 'message', label: 'Message', icon: 'fa-envelope', href: route('fan.communication', {}, false) },
                    {
                        id: 'follow',
                        label: isFollowing ? 'Unfollow' : 'Follow',
                        icon: isFollowing ? 'fa-user-check' : 'fa-user-plus',
                        variant: isFollowing ? undefined : 'primary',
                        onClick: () => router.post(route('fan.follow.toggle', profile.id), {}, { preserveScroll: true }),
                    },
                ] }}
                sectionsTitle="Profile"
                panel={{ content: <Identity name={profile.name} team={profile.team_support} stats={socialStats} portrait={portrait} /> }}
                sections={[
                    profile.bio && { id: 'about', label: 'About', icon: 'fa-quote-left', render: () => <p className="dash-text">{profile.bio}</p> },
                    ...community({ userTribes, userPosts, followers, followingList, flagOf }),
                ].filter(Boolean)}
            />
        </FanLayout>
    );
}

const counted = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Identity({ name, team, sub, stats, portrait }) {
    return (
        <IdentityPreview
            name={name}
            sub={sub}
            avatarSlot={portrait}
            badge={team || undefined}
            rows={[
                { icon: 'fas fa-users', value: counted(stats.followers, 'follower') },
                { icon: 'fas fa-layer-group', value: counted(stats.tribes, 'tribe') },
                { icon: 'fas fa-comment-alt', value: counted(stats.posts, 'post') },
            ]}
        />
    );
}

/** The team is picked in a dialog: the flag it shows is what frames the picture. */
function TeamField({ team, flag, note, error, onOpen }) {
    return (
        <div className="tfe-form-field">
            <span className="tfe-form-label" id="profile-team">Supporting team</span>
            <button type="button" className="tfe-team-field" aria-describedby="profile-team" onClick={onOpen}>
                <span className="tfe-team-field__flag">{flag ? <img src={flag} alt="" /> : <i className="fas fa-futbol" aria-hidden="true" />}</span>
                <span className="tfe-team-field__body">
                    <span className="tfe-team-field__name">{team || 'No team chosen yet'}</span>
                    <span className="tfe-team-field__hint">{note}</span>
                </span>
                <span className="tfe-team-field__cta">{team ? 'Change' : 'Choose'} <i className="fas fa-chevron-right" aria-hidden="true" /></span>
            </button>
            {error && <p className="tfe-form-error">{error}</p>}
        </div>
    );
}

/** The sections both profiles end with: posts, tribes and people. */
function community({ userTribes, userPosts, followers, followingList, flagOf, mine = false }) {
    const people = (list, empty) => () => (list.length ? (
        <ul className="dash-people">
            {list.map((p) => (
                <li key={p.id}>
                    <Link href={route('fan.profile.user', p.id)}>
                        <TeamAvatar src={photoOf(p.avatar)} name={p.name} team={p.team_support} teamFlag={flagOf(p.team_support)} size={44} />
                        <span className="dash-stack"><strong>{p.name}</strong><small>{p.team_support ? `Supports ${p.team_support}` : 'Fan'}</small></span>
                    </Link>
                </li>
            ))}
        </ul>
    ) : <RecordList rows={[]} empty={empty} emptyIcon="fa-user-group" />);

    return [
        {
            id: 'posts',
            label: 'Posts',
            icon: 'fa-comment-alt',
            render: () => (
                <RecordList
                    empty={mine ? 'You have not posted yet.' : 'No posts to show.'}
                    emptyIcon="fa-pencil-alt"
                    rows={userPosts.map((p) => ({
                        id: p.id,
                        href: route('fan.feed.post.show', p.id),
                        icon: 'fa-comment-alt',
                        title: p.content.length > 80 ? `${p.content.slice(0, 80)}…` : p.content || 'Photo',
                        text: `${p.likes_count} likes · ${p.comment_count} comments`,
                        end: p.created_at,
                    }))}
                />
            ),
        },
        {
            id: 'tribes',
            label: 'Tribes',
            icon: 'fa-layer-group',
            count: userTribes.length,
            render: () => (
                <RecordList
                    empty={mine ? 'You are not in a tribe yet.' : 'Not in a tribe yet.'}
                    emptyIcon="fa-users-slash"
                    rows={userTribes.map((t) => ({ id: t.id, href: route('fan.tribes.show', t.id), icon: 'fa-users', title: t.name }))}
                />
            ),
        },
        { id: 'followers', label: 'Followers', icon: 'fa-users', count: followers.length, render: people(followers, 'No followers yet.') },
        { id: 'following', label: 'Following', icon: 'fa-user-group', count: followingList.length, render: people(followingList, 'Not following anyone yet.') },
    ];
}
