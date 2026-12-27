import React, { useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import { AdminPageHero, AdminPageLayout, AdminSectionCard } from '@okjt/dashboard';

/** What the server said about the last action, as a toast (most pages used to drop it). */
function useFlashToast() {
    const { flash } = usePage().props;
    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
    }, [flash]);
}

/**
 * The one layout a dashboard page renders through on the OKJT kit, arranged
 * as Najenga's (its Components/DashboardPage), in TFE's colours:
 *
 *   1. a short top: the title, with the page's figures beside it
 *   2. one card that fits the screen (only its body scrolls), with the page's
 *      filters or sections in the panel beside it (chips on a phone)
 *   + the floating toolbar, which has every action: the page's, and those of
 *     the row that is picked
 *
 * Give a page's content as `children`, or `sections` (the kit's: each its own
 * content). The card is named after the panel's chosen item unless
 * `card.title` names it. List the page in KitShell's KIT_PAGE_PREFIXES.
 *
 * @param {object}    hero      { title, subtitle, breadcrumbs: [{ label, href? }] }; an href is a PATH
 * @param {ReactNode} [summary] AdminSummaryCards (drawn as plain figures)
 * @param {object}    [toolbar] { search, filters, view, actions, selection }; an action's href is a PATH
 * @param {object}    [panel]   the kit's side panel; left out: none
 * @param {Array}     [sections], {string} [sectionsTitle]
 * @param {object|false} [card] { title, description, actions, footer, flush (no padding, for a table) };
 *                              false leaves the content without a card
 */
export default function DashboardPage({ hero, summary = null, toolbar = null, panel = null, sections, sectionsTitle, card = {}, bodyClassName = '', children }) {
    useFlashToast();
    const chosen = panel?.items?.find((item) => item.id === panel.activeId);
    return (
        <AdminPageLayout
            hero={<AdminPageHero {...hero} />}
            summary={summary}
            toolbar={toolbar}
            // With sections the panel is their switcher.
            panel={sections ? undefined : panel ?? false}
            sections={sections}
            sectionsTitle={sectionsTitle}
            fill={!sections && card !== false}
            bodyClassName={card === false ? bodyClassName : ''}
        >
            {sections || card === false ? children : (
                <AdminSectionCard
                    title={card.title || chosen?.label || hero.title}
                    description={card.description}
                    actions={card.actions}
                    footer={card.footer}
                    flush={card.flush}
                    bodyClassName={bodyClassName}
                >
                    {children}
                </AdminSectionCard>
            )}
        </AdminPageLayout>
    );
}
