import React, { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import TfeModal from '@/Components/Common/TfeModal';
import ModalRow, { ModalFact } from '@/Components/Common/ModalRow';
import ContentCard from '@/Components/Common/ContentCard';
import TeamPickerDialog from '@/Components/Common/TeamPickerDialog';
import { useTournamentTeams } from '@/Hooks/useTournamentTeams';
import { formatDate, formatNumber } from '@/lib/utils';

const FORM = 'admin-user-form';

const adminNote = (isMe, isOwner) => {
    if (isMe) return 'You cannot remove your own admin access. Ask another owner.';
    return isOwner ? 'Can open the admin. What they may change there is under Share.' : 'Only an owner decides who is an admin.';
};

/**
 * One person's account: what they have done, their details, what they may
 * reach and what they agreed to. Every editable tab is part of the same form,
 * so Save keeps all of it.
 *
 * Mount it with `key={user.id}` only while a person is open: the form reads
 * its values on first mount.
 */
export default function UserDialog({ user, isMe, onClose }) {
    const { assetUrl, tournament, auth } = usePage().props;
    const isOwner = auth.adminRole === 'owner';
    const [tab, setTab] = useState('summary');
    const [picking, setPicking] = useState(false);
    const teams = useTournamentTeams({ assetUrl }).map((t) => ({ name: t.value, flag: t.flag }));
    const { data, setData, put, processing, errors, isDirty } = useForm({
        name: user.name || '',
        email: user.email || '',
        team_support: user.team_support || '',
        bio: user.bio || '',
        is_admin: !!user.is_admin,
        is_partner: !!user.is_partner,
        marketing_consent: !!user.marketing_consent,
        community_consent: !!user.community_consent,
        terms_agreed: !!user.terms_agreed,
    });

    const save = (e) => {
        e.preventDefault();
        put(route('admin.users.update', user.id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: onClose,
            // The field at fault may be on another tab.
            onError: () => setTab('details'),
        });
    };

    const toggle = (field, title, desc, disabled = false) => (
        <ModalRow title={title} desc={desc} htmlFor={`user-${field}`}>
            <span className="tfe-check">
                <input
                    id={`user-${field}`}
                    type="checkbox"
                    checked={data[field]}
                    disabled={disabled}
                    onChange={(e) => setData(field, e.target.checked)}
                />
            </span>
        </ModalRow>
    );

    return (
        <>
            <TfeModal
                open
                onClose={onClose}
                label="User"
                title={user.name}
                activeTab={tab}
                onTabChange={setTab}
                tabs={[
                    { id: 'summary', label: 'Summary', icon: 'fas fa-id-card' },
                    { id: 'details', label: 'Details', icon: 'fas fa-user-edit' },
                    { id: 'access', label: 'Access', icon: 'fas fa-user-shield' },
                    { id: 'consent', label: 'Consent', icon: 'fas fa-file-signature' },
                ]}
                footer={tab === 'summary' ? (
                    <button key="close" type="button" className="tfe-btn" onClick={onClose}>Close</button>
                ) : (
                    <>
                        <button key="cancel" type="button" className="tfe-btn" onClick={onClose} disabled={processing}>Cancel</button>
                        <button key="save" type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={processing || !isDirty}>
                            {processing ? 'Saving…' : 'Save changes'}
                        </button>
                    </>
                )}
            >
                {tab === 'summary' && (
                    <>
                        <ContentCard title="Account">
                            <ModalFact title="Email" value={user.email} />
                            <ModalFact title="Email verified" value={user.email_verified_at ? 'Yes' : 'Not yet'} />
                            <ModalFact title="Joined" value={formatDate(user.created_at)} />
                            <ModalFact title="Supports" value={user.team_support || 'No team chosen'} />
                        </ContentCard>
                        <ContentCard title="Activity">
                            <ModalFact title="Posts" value={formatNumber(user.posts_count)} />
                            <ModalFact title="Predictions" value={formatNumber(user.predictions_count)} />
                            <ModalFact title="Event RSVPs" value={formatNumber(user.events_count)} />
                            <ModalFact title="Followers" value={formatNumber(user.followers_count)} />
                        </ContentCard>
                    </>
                )}

                <form id={FORM} onSubmit={save}>
                    {tab === 'details' && (
                        <>
                            <div className="tfe-form-field">
                                <label className="tfe-form-label" htmlFor="user-name">Name</label>
                                <input id="user-name" className="tfe-input" value={data.name} onChange={(e) => setData('name', e.target.value)} />
                                {errors.name && <div className="tfe-form-error">{errors.name}</div>}
                            </div>
                            <div className="tfe-form-field">
                                <label className="tfe-form-label" htmlFor="user-email">Email</label>
                                <input id="user-email" type="email" className="tfe-input" value={data.email} onChange={(e) => setData('email', e.target.value)} />
                                {errors.email && <div className="tfe-form-error">{errors.email}</div>}
                            </div>
                            <div className="tfe-form-field">
                                <span className="tfe-form-label">Supporting team</span>
                                <button type="button" className="tfe-team-field" onClick={() => setPicking(true)}>
                                    <span className="tfe-team-field__body">
                                        <span className="tfe-team-field__name">{data.team_support || 'No team chosen yet'}</span>
                                    </span>
                                    <span className="tfe-team-field__cta">
                                        {data.team_support ? 'Change' : 'Choose'} <i className="fas fa-chevron-right" aria-hidden="true" />
                                    </span>
                                </button>
                            </div>
                            <div className="tfe-form-field">
                                <label className="tfe-form-label" htmlFor="user-bio">Bio</label>
                                <textarea id="user-bio" rows={5} maxLength={1000} className="tfe-textarea" value={data.bio} onChange={(e) => setData('bio', e.target.value)} />
                                {errors.bio && <div className="tfe-form-error">{errors.bio}</div>}
                            </div>
                        </>
                    )}
                    {tab === 'access' && (
                        <ContentCard>
                            {toggle('is_admin', 'Admin', adminNote(isMe, isOwner), isMe || !isOwner)}
                            {toggle('is_partner', 'Partner', 'Can use the partner dashboard. Their type and public page are under Partners.')}
                        </ContentCard>
                    )}
                    {tab === 'consent' && (
                        <ContentCard>
                            {toggle('marketing_consent', 'Marketing', 'Offers and promotions.')}
                            {toggle('community_consent', 'Community', 'Newsletter and community updates.')}
                            {toggle('terms_agreed', 'Terms of service', 'Whether they have accepted the terms.')}
                        </ContentCard>
                    )}
                </form>
            </TfeModal>
            <TeamPickerDialog
                open={picking}
                onClose={() => setPicking(false)}
                teams={teams}
                value={data.team_support}
                onSelect={(name) => setData('team_support', name)}
                tournament={tournament?.short_name}
            />
        </>
    );
}
