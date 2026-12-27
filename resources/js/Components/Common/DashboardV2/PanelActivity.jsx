import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { formatDateTime, formatMoney } from '@/lib/utils';

/**
 * What the side panel says on any page: a fan's one next step (NextStep, as
 * on the dashboard) and the latest notifications, the bell's own rows.
 */
export default function PanelActivity() {
    const { auth, nextStep } = usePage().props;
    const notifications = auth?.notifications || [];
    return (
        <div className="tfe-dv2-panel__body tfe-kit-activity">
            {nextStep && (
                <section>
                    <p className="tfe-dv2-panel__label">Next step</p>
                    <div className="tfe-dv2-panel__next">
                        <p className="tfe-dv2-panel__next-title">{nextStep.title}</p>
                        {nextStep.amount > 0 && (
                            <p className="tfe-dv2-panel__next-amount">{formatMoney(nextStep.amount, nextStep.currency || 'USD')}</p>
                        )}
                        <Link href={nextStep.href} className="tfe-btn tfe-btn--sm tfe-btn--filled">{nextStep.cta}</Link>
                    </div>
                </section>
            )}

            <section>
                <p className="tfe-dv2-panel__label">Recent activity</p>
                {notifications.length === 0 ? (
                    <p className="tfe-dv2-panel__empty">Nothing new. Quotes, payments and replies show up here.</p>
                ) : (
                    <ul className="tfe-dv2-panel__list">
                        {notifications.map((n) => {
                            const data = n.data || n;
                            const body = (
                                <>
                                    <span className="tfe-dv2-panel__rowicon" aria-hidden="true"><i className={data.icon || 'fas fa-info-circle'}></i></span>
                                    <span className="tfe-dv2-panel__rowtext">
                                        <span>{data.title || 'Notification'}</span>
                                        {(data.body || data.message) && <small>{data.body || data.message}</small>}
                                        {n.created_at && <small className="tfe-dv2-panel__time">{formatDateTime(n.created_at)}</small>}
                                    </span>
                                    {!n.read_at && <span className="tfe-dv2-panel__dot" aria-label="Unread" />}
                                </>
                            );
                            return (
                                <li key={n.id}>
                                    {data.action_url && n.id
                                        ? <Link href={route('notifications.open', n.id)} className="tfe-dv2-panel__row">{body}</Link>
                                        : <div className="tfe-dv2-panel__row">{body}</div>}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
}
