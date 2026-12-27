import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { RecordList } from '@/Components/Common/DashboardBlocks';
import VirtualCardFace from '@/Components/Fan/VirtualCardFace';
import { formatDateTime, formatMoney, statusLabel } from '@/lib/utils';
import '../../../css/virtual-card.css';

/** A wallet's amount without its code when the code is already on the tile. */
const walletAmount = (amount, code) => formatMoney(amount, code).replace(new RegExp(`^${code}\\s*`), '');

/** The multicurrency card: a demo. No real card is issued and no money is held. */
export default function VirtualCard({ card, partner }) {
    const [busy, setBusy] = useState(false);
    const issuer = partner?.display_name || 'Ecobank Fan Finance';
    const activate = () => router.post(route('fan.virtual-card.activate'), {}, {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
    });
    const face = (
        <div className="vcard-panel" style={{ '--vcard-accent': partner?.theme_accent || '#0072CE' }}>
            <VirtualCardFace
                issuer={issuer}
                logoUrl={partner?.logo_url}
                {...(card ? { holder: card.holder_name, expiry: card.expiry, last4: card.last4, network: card.network || 'visa' } : { placeholder: true })}
            />
            <p className="dash-note">{card ? `${statusLabel(card.status)}. ` : ''}Demo card: no real card is issued and no money is held.</p>
        </div>
    );
    const page = {
        hero: { title: 'Virtual card', subtitle: `One card, seven currencies, from ${issuer}.`, breadcrumbs: [{ label: 'Virtual card' }] },
        toolbar: { actions: [
            { id: 'activate', label: busy ? 'Activating…' : 'Activate my card', icon: 'fa-plus', variant: 'primary', hidden: !!card, disabled: busy, onClick: activate },
            { id: 'partner', label: `About ${issuer}`, icon: 'fa-building-columns', hidden: !partner?.slug, href: partner?.slug && `/partners/${partner.slug}` },
        ] },
    };

    if (!card) {
        return (
            <FanLayout title="Virtual card">
                <DashboardPage {...page} panel={{ id: 'card', title: 'Your card', icon: 'fa-credit-card', content: face }} card={{ title: 'What it does' }}>
                    <RecordList rows={[
                        { id: 1, icon: 'fa-globe-africa', title: 'Seven currencies', text: 'USD, EUR, GBP, KES, ZAR, NGN and XOF' },
                        { id: 2, icon: 'fa-bolt', title: 'Ready at once', text: 'No plastic to wait for' },
                        { id: 3, icon: 'fa-receipt', title: 'Every payment in one list', text: 'What you paid, where and in which currency' },
                    ]} />
                </DashboardPage>
            </FanLayout>
        );
    }

    const codes = Object.keys(card.balances || {});
    return (
        <FanLayout title="Virtual card">
            <DashboardPage
                {...page}
                sectionsTitle="Your card"
                panel={{ content: face, contentLabel: 'Your card', contentIcon: 'fa-credit-card' }}
                sections={[
                    {
                        id: 'balances',
                        label: 'Balances',
                        icon: 'fa-wallet',
                        count: codes.length,
                        description: 'Every currency your card can spend in.',
                        render: () => (
                            <div className="vcard-wallets">
                                {codes.map((code, i) => (
                                    <div key={code} className={`vcard-wallet${i === 0 ? ' is-primary' : ''}`}>
                                        <div className="vcard-wallet__head">
                                            <span className="vcard-wallet__code">{code}</span>
                                            {i === 0 && <span className="vcard-wallet__primary">Main</span>}
                                        </div>
                                        <p className="vcard-wallet__amount">{walletAmount(card.balances[code], code)}</p>
                                    </div>
                                ))}
                            </div>
                        ),
                    },
                    {
                        id: 'payments',
                        label: 'Payments',
                        icon: 'fa-receipt',
                        count: (card.transactions || []).length,
                        render: () => (
                            <RecordList
                                rows={(card.transactions || []).map((t) => ({
                                    id: t.id,
                                    icon: t.kind === 'credit' ? 'fa-arrow-down' : 'fa-arrow-up',
                                    title: t.merchant,
                                    text: [t.category && statusLabel(t.category), formatDateTime(t.posted_at), t.reference].filter(Boolean).join(' · '),
                                    end: `${t.kind === 'credit' ? '+' : '−'}${formatMoney(t.amount, t.currency)}`,
                                }))}
                                empty="No payments yet."
                                emptyIcon="fa-receipt"
                            />
                        ),
                    },
                ]}
            />
        </FanLayout>
    );
}
