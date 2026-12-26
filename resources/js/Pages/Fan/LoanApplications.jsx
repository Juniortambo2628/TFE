import React, { useState } from 'react';
import { Head, router, Link } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import SummaryTiles from '@/Components/Common/SummaryTiles';
import PoweredByBadge from '@/Components/Common/PoweredByBadge';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import AccentCard from '@/Components/Common/AccentCard';
import RequestFinancingWizard from '@/Components/Fan/RequestFinancingWizard';
import { formatDate, formatMoney } from '@/lib/utils';
import { useTournament } from '@/Context/TournamentContext';

/**
 * Fan-side "My Financing" surface.
 *
 * Sprint 43 — the inline "Apply for financing" form is gone. In its
 * place: a grid of partner financing packages (Listings published by
 * finance partners) when any are approved+active for the active
 * tournament, and a request-financing CTA that either opens the
 * wizard (against a saved budget) or sends the fan to the budget
 * calculator to build one first. The wizard collects the basics plus
 * explicit consent to share the fan's details with the finance
 * partner, and confirms the request has been made.
 */
export default function LoanApplications({
    auth,
    loans = [],
    financePartners = [],
    offerings = [],
    savedBudgets = [],
    stats = {},
}) {
    const { tournament } = useTournament();
    const hasPartners = financePartners.length > 0;
    const hasBudgets = savedBudgets.length > 0;
    const [wizardOpen, setWizardOpen] = useState(false);

    const [withdrawing, setWithdrawing] = useState(null); // the loan id being asked about
    const [busy, setBusy] = useState(false);

    const withdraw = () => router.delete(route('fan.loan-applications.destroy', withdrawing), {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => { setBusy(false); setWithdrawing(null); },
    });

    return (
        <FanLayout title="Financing">
            <Head title="Financing" />

            <DashboardHero
                role="fan"
                title="My financing"
                subtitle={`Explore financing packages or request bespoke terms against your ${tournament?.short_name || 'tournament'} trip.`}
                breadcrumbs={[
                    { label: 'Wallet', href: route('fan.wallet') },
                    { label: 'Financing' },
                ]}
            />

            <SummaryTiles
                items={[
                    { label: 'Applications',       value: stats.total ?? 0,                                    icon: 'fa-file-invoice-dollar', accent: 'red',  subtext: `${stats.pending ?? 0} pending` },
                    { label: 'Approved',           value: formatMoney(stats.approved_amount ?? 0, 'USD'),      icon: 'fa-check-circle',        accent: 'blue', subtext: 'Underwritten so far' },
                    { label: 'Disbursed',          value: formatMoney(stats.disbursed_amount ?? 0, 'USD'),     icon: 'fa-hand-holding-usd',    accent: 'teal', subtext: 'Landed in your account' },
                    { label: 'Partners available', value: financePartners.length,                              icon: 'fa-university',          accent: 'rose', subtext: 'Verified finance partners' },
                ]}
            />

            <FinancingOptionsSection
                offerings={offerings}
                hasBudgets={hasBudgets}
                hasPartners={hasPartners}
                onRequestFinancing={() => setWizardOpen(true)}
            />

            <div className="content-card mt-4 p-4">
                <div className="card-header d-flex align-items-center gap-2">
                    <i className="fas fa-list-check"></i>
                    <h3>My applications</h3>
                </div>

                {loans.length === 0 ? (
                    <ApplicationsEmpty
                        hasPartners={hasPartners}
                        hasBudgets={hasBudgets}
                        onRequestFinancing={() => setWizardOpen(true)}
                    />
                ) : (
                    <div className="loan-list mt-3">
                        {loans.map((loan) => <LoanRow key={loan.id} loan={loan} onWithdraw={setWithdrawing} />)}
                    </div>
                )}
            </div>

            <RequestFinancingWizard
                open={wizardOpen}
                onClose={() => setWizardOpen(false)}
                budgets={savedBudgets}
                partners={financePartners}
                tournament={tournament}
            />

            <ConfirmationDialog
                open={withdrawing !== null}
                onOpenChange={(open) => { if (!open) setWithdrawing(null); }}
                title="Withdraw this application?"
                description="The finance partner will no longer see it. To ask again, you send a new request."
                confirmText="Withdraw"
                cancelText="Keep it"
                variant="destructive"
                onConfirm={withdraw}
                isLoading={busy}
            />
        </FanLayout>
    );
}

/* ── Section: financing options ─────────────────────────────────────── */

function FinancingOptionsSection({ offerings, hasBudgets, hasPartners, onRequestFinancing }) {
    const hasOfferings = offerings.length > 0;

    return (
        <div className="content-card mt-4 p-4">
            <div className="card-header d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                    <i className="fas fa-hand-holding-usd"></i>
                    <h3>Financing options</h3>
                </div>
                <span className="text-white-50 small">
                    {hasOfferings
                        ? `${offerings.length} ${offerings.length === 1 ? 'package' : 'packages'} available`
                        : 'Custom request'}
                </span>
            </div>

            {hasOfferings ? (
                <>
                    <p className="text-white-50 mt-3 mb-3" style={{ maxWidth: 640 }}>
                        Packages published by verified finance partners for this tournament.
                        Pick one to see the terms, or request bespoke financing against your budget.
                    </p>
                    <div className="row g-3">
                        {offerings.map((o) => (
                            <div key={o.id} className="col-md-6 col-lg-4 col-xl-3">
                                <OfferingCard offering={o} />
                            </div>
                        ))}
                    </div>
                    <RequestCustomRow
                        variant="inline"
                        hasBudgets={hasBudgets}
                        onRequestFinancing={onRequestFinancing}
                    />
                </>
            ) : (
                <RequestCustomRow
                    variant="hero"
                    hasBudgets={hasBudgets}
                    hasPartners={hasPartners}
                    onRequestFinancing={onRequestFinancing}
                />
            )}
        </div>
    );
}

function OfferingCard({ offering }) {
    const accent = offering.publisher?.theme_accent || '#0072CE';
    return (
        <AccentCard
            LinkComponent={Link}
            href={route('fan.packages.show', offering.id)}
            accent={accent}
            // The partner's image is the card's background with the text over
            // it (Nov 2026): as a floating thumbnail it sat on the title.
            cover={offering.hero_image || undefined}
            artwork={offering.hero_image ? undefined : { icon: 'fas fa-hand-holding-usd' }}
            title={offering.name}
            desc={offering.description}
            eyebrow={offering.publisher?.display_name}
            meta={[
                { label: 'From', value: formatMoney(offering.base_price, offering.currency || 'USD') },
            ]}
            cta={{ label: offering.is_sold_out ? 'Sold out' : 'View details', icon: offering.is_sold_out ? null : 'fas fa-arrow-right' }}
        />
    );
}

function RequestCustomRow({ variant, hasBudgets, hasPartners = true, onRequestFinancing }) {
    if (variant === 'inline') {
        return (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-4 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div>
                    <div className="text-white fw-semibold">Nothing here fits?</div>
                    <div className="text-white-50 small">
                        Request bespoke financing against your proposed budget.
                    </div>
                </div>
                {hasBudgets ? (
                    <button type="button" onClick={onRequestFinancing} className="tfe-btn tfe-btn--filled" disabled={!hasPartners}>
                        <i className="fas fa-file-signature"></i>
                        Request financing
                    </button>
                ) : (
                    <Link href={route('fan.budget-calculator')} className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-calculator"></i>
                        Build a budget
                    </Link>
                )}
            </div>
        );
    }

    if (!hasPartners) {
        return (
            <div className="tfe-empty mt-3">
                <div className="tfe-empty__icon"><i className="fas fa-university"></i></div>
                <h4 className="tfe-empty__title">No finance partners onboarded yet</h4>
                <p className="tfe-empty__body">
                    Verified banks and lenders will show up here as soon as they publish
                    packages for this tournament.
                </p>
            </div>
        );
    }

    return (
        <div className="tfe-empty mt-3">
            <div className="tfe-empty__icon"><i className="fas fa-hand-holding-usd"></i></div>
            <h4 className="tfe-empty__title">
                {hasBudgets ? 'Request financing against your budget' : 'Build your budget first'}
            </h4>
            <p className="tfe-empty__body">
                {hasBudgets
                    ? 'No pre-published packages yet — send a bespoke request to a verified finance partner using your proposed budget as the basis.'
                    : 'Open the budget calculator, save your itinerary, then come back to request financing against the full trip.'}
            </p>
            <div className="tfe-empty__action">
                {hasBudgets ? (
                    <button type="button" onClick={onRequestFinancing} className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-file-signature"></i>
                        Request financing
                    </button>
                ) : (
                    <Link href={route('fan.budget-calculator')} className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-calculator"></i>
                        Open the budget calculator
                    </Link>
                )}
            </div>
        </div>
    );
}

function ApplicationsEmpty({ hasPartners, hasBudgets, onRequestFinancing }) {
    if (!hasPartners) {
        return (
            <div className="tfe-empty mt-3">
                <div className="tfe-empty__icon"><i className="fas fa-file-invoice-dollar"></i></div>
                <h4 className="tfe-empty__title">No applications yet</h4>
                <p className="tfe-empty__body">
                    Once verified finance partners are onboarded for this tournament,
                    your submitted requests will show up here.
                </p>
            </div>
        );
    }

    return (
        <div className="tfe-empty mt-3">
            <div className="tfe-empty__icon"><i className="fas fa-file-invoice-dollar"></i></div>
            <h4 className="tfe-empty__title">No applications yet</h4>
            <p className="tfe-empty__body">
                {hasBudgets
                    ? 'Send your first request — it takes a minute and the partner replies inside the platform.'
                    : 'Build a budget first, then request financing against the full trip.'}
            </p>
            <div className="tfe-empty__action">
                {hasBudgets ? (
                    <button type="button" onClick={onRequestFinancing} className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-file-signature"></i>
                        Request financing
                    </button>
                ) : (
                    <Link href={route('fan.budget-calculator')} className="tfe-btn tfe-btn--filled">
                        <i className="fas fa-calculator"></i>
                        Open the budget calculator
                    </Link>
                )}
            </div>
        </div>
    );
}

/* ── Loan row ───────────────────────────────────────────────────────── */

const STAGES = ['PENDING', 'APPROVED', 'DISBURSED'];

function LoanRow({ loan, onWithdraw }) {
    const activeIdx = STAGES.indexOf(loan.status);
    const rejected = loan.status === 'REJECTED';

    return (
        <div className="loan-row">
            <div className="loan-row__head">
                <div>
                    <div className="loan-row__ref">{loan.reference_id}</div>
                    <div className="loan-row__amount">{formatMoney(loan.amount, 'USD')}</div>
                    {loan.purpose && <div className="loan-row__purpose">{loan.purpose}</div>}
                </div>
                <div className="loan-row__meta">
                    <span className={`loan-status loan-status--${loan.status.toLowerCase()}`}>{loan.status}</span>
                    {loan.status === 'PENDING' && (
                        <button className="tfe-btn tfe-btn--sm" onClick={() => onWithdraw(loan.id)}>
                            Withdraw
                        </button>
                    )}
                </div>
            </div>

            {loan.partner && (
                <div className="loan-row__partner">
                    <PoweredByBadge publisher={loan.partner} variant="chip" />
                </div>
            )}

            {!rejected && (
                <div className="loan-timeline">
                    {STAGES.map((stage, i) => (
                        <div
                            key={stage}
                            className={`loan-timeline__step${i <= activeIdx ? ' is-done' : ''}${i === activeIdx ? ' is-current' : ''}`}
                        >
                            <span className="loan-timeline__dot"></span>
                            <span className="loan-timeline__label">{stage}</span>
                        </div>
                    ))}
                </div>
            )}

            <div className="loan-row__facts">
                {loan.budget && (
                    <span>
                        <i className="fas fa-file-invoice me-1"></i>
                        Attached to {loan.budget.reference_id} (
                        {formatMoney(loan.budget.total_cost, loan.budget.currency || 'USD')}
                        {loan.budget.nights ? ` · ${loan.budget.nights} nights` : ''}
                        )
                    </span>
                )}
                {loan.interest_rate != null && (
                    <span><i className="fas fa-percent me-1"></i>{Number(loan.interest_rate).toFixed(2)}% interest</span>
                )}
                <span><i className="far fa-calendar me-1"></i>Applied {formatDate(loan.created_at)}</span>
            </div>

            {loan.notes && (
                <div className="loan-row__notes">
                    <strong>Notes:</strong> {loan.notes}
                </div>
            )}
        </div>
    );
}
