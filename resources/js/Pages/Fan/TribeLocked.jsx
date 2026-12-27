import React from 'react';
import { useForm } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { FieldGrid } from '@/Components/Common/FormFields';
import { EmptyRecords } from '@/Components/Common/RecordsPage';
import { formatNumber } from '@/lib/utils';
import { PRIVACY } from './Tribes';

const FORM = 'tribe-request';

/** A tribe the fan cannot read yet: what it is, and what they can do about it. */
export default function TribeLocked({ tribe }) {
    const privacy = PRIVACY[tribe.privacy] || PRIVACY.private;
    const form = useForm({ message: '' });
    const canAsk = tribe.can_request && !tribe.has_pending_request;
    const send = (e) => {
        e.preventDefault();
        form.post(route('fan.tribes.join', tribe.id), { preserveScroll: true });
    };

    return (
        <FanLayout title={tribe.name}>
            <DashboardPage
                hero={{ title: tribe.name, subtitle: tribe.description || 'Only members can read this tribe.', breadcrumbs: [{ label: 'Tribes', href: route('fan.tribes', {}, false) }, { label: tribe.name }] }}
                toolbar={{ actions: [{ id: 'all', label: 'All tribes', icon: 'fa-layer-group', href: route('fan.tribes', {}, false) }] }}
                card={{
                    title: canAsk ? 'Ask to join' : 'Members only',
                    footer: canAsk && (
                        <div className="dash-save">
                            <span>A tribe admin reads every request.</span>
                            <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={form.processing}>
                                {form.processing ? 'Sending…' : 'Send request'}
                            </button>
                        </div>
                    ),
                }}
            >
                <FactList facts={[['Privacy', `${privacy.label}: ${privacy.blurb.toLowerCase()}`], ['Members', formatNumber(tribe.member_count)]]} />
                {canAsk ? (
                    <form id={FORM} onSubmit={send}>
                        <FieldGrid form={form} prefix="request" columns={1} fields={[
                            { name: 'message', label: 'A note to the admins (optional)', type: 'textarea', rows: 3, placeholder: 'Why you want to join…' },
                        ]} />
                    </form>
                ) : tribe.has_pending_request ? (
                    <EmptyRecords icon="fa-user-clock" title="Request pending" body="A tribe admin will review it." />
                ) : (
                    <EmptyRecords icon={privacy.icon} title={`This tribe is ${privacy.label.toLowerCase()}`} body="An admin has to add you." />
                )}
            </DashboardPage>
        </FanLayout>
    );
}
