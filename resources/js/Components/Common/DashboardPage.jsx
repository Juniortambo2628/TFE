import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import { AdminPageHero, AdminPageLayout, AdminSectionCard } from '@okjt/dashboard';
import TfeModal from '@/Components/Common/TfeModal';
import useIsNarrow from '@/hooks/useIsNarrow';
import '../../../css/dashboard-blocks.css';

/** What the server said about the last action, as a toast (most pages used to drop it). */
function useFlashToast() {
    const { flash } = usePage().props;
    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
    }, [flash]);
}

/** `hidden: true` takes an action away, from the page's own and from a picked record's. */
const shownOnly = (toolbar) => toolbar && {
    ...toolbar,
    actions: toolbar.actions?.filter((a) => a && !a.hidden),
    selection: toolbar.selection && { ...toolbar.selection, actions: toolbar.selection.actions?.filter((a) => a && !a.hidden) },
};

/**
 * The one layout a dashboard page renders through on the OKJT kit, arranged
 * as Najenga's (its Components/DashboardPage), in TFE's colours:
 *
 *   1. a short top: the title, with the page's figures beside it
 *   2. one card that fits the screen (only its body scrolls), with the page's
 *      filters or sections in the panel beside it (chips on a phone)
 *      Every page has the panel (the owner's rule, Dec 2026): one without its
 *      own filters or sections gets the shell's (KitShell's useDefaultPanel):
 *      the other pages of its menu group and the latest activity.
 *   + the floating toolbar, which has every action: the page's, and those of
 *     the row that is picked
 *
 * Give a page's content as `children`, or `sections` (the kit's: each its own
 * content). The card is named after the panel's chosen item unless
 * `card.title` names it. There is no way to leave the panel or the card out:
 * tests/JS/dashboardPages.test.mjs holds every dashboard page to this.
 *
 * @param {object}    hero      { title, subtitle, breadcrumbs: [{ label, href? }] }; an href is a PATH
 * @param {ReactNode} [summary] AdminSummaryCards (drawn as plain figures)
 * @param {object}    [toolbar] { search, filters, view, actions, selection }; an action's href is a PATH
 * @param {object}    [panel]   the kit's side panel; left out: the shell's own. With `content`, also
 *                              `contentLabel` and `contentIcon`: its toolbar button on a small screen
 * @param {Array}     [sections], {string} [sectionsTitle]
 * @param {object}    [card]    { title, description, actions, footer, flush (no padding, for a table) }
 */
export default function DashboardPage({ hero, summary = null, toolbar = null, panel, sections, sectionsTitle, card = {}, bodyClassName = '', children }) {
    useFlashToast();
    const narrow = useIsNarrow();
    const [asideOpen, setAsideOpen] = useState(false);
    // On a small screen the kit opens the panel's content in a sheet each time
    // a section or filter is picked, over the very thing that was picked. So
    // there it is a button on the toolbar instead. Kit candidate.
    const { contentLabel = 'Preview', contentIcon = 'fa-eye', ...sidePanel } = panel || {};
    const aside = narrow && (sections || panel?.items?.length > 0) && panel?.content;
    if (aside) sidePanel.content = undefined;
    const tools = aside ? {
        ...toolbar,
        actions: [...(toolbar?.actions || []), { id: 'aside', label: contentLabel, icon: contentIcon, onClick: () => setAsideOpen(true) }],
    } : toolbar;
    const chosen = panel?.items?.find((item) => item.id === panel.activeId);
    return (
        <>
            <AdminPageLayout
                hero={<AdminPageHero {...hero} />}
                summary={summary}
                toolbar={shownOnly(tools)}
                // With sections the panel is their switcher; what `panel` gives
                // (its `content`: a live preview, say) goes under it.
                panel={panel ? sidePanel : undefined}
                sections={sections}
                sectionsTitle={sectionsTitle}
                fill={!sections}
            >
                {sections ? children : (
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
            {aside && (
                <TfeModal open={asideOpen} onClose={() => setAsideOpen(false)} fit size="sm" label={hero.title} title={contentLabel}>
                    {aside}
                </TfeModal>
            )}
        </>
    );
}
