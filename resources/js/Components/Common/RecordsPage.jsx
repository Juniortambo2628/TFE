import React, { useLayoutEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AdminPagination, AdminRecordTable, AdminSummaryCards, useRowSelection } from '@okjt/dashboard';
import AccentCard from '@/Components/Common/AccentCard';
import DashboardPage from '@/Components/Common/DashboardPage';
import { fitColumns } from '@/lib/fitColumns';

const VIEWS = [
    { value: 'table', icon: 'fa-list', label: 'List' },
    { value: 'cards', icon: 'fa-table-cells-large', label: 'Cards' },
];

/** The kit's figures, beside the title: [{ label, value, hint?, active?, onClick? }]. */
export const Figures = ({ items }) => <AdminSummaryCards cards={items.filter(Boolean)} />;

/** What a card, or a whole page, says when it has nothing in it. */
export function EmptyRecords({ icon = 'fa-inbox', title, body, children }) {
    return (
        <div className="tfe-empty">
            <div className="tfe-empty__icon"><i className={`fas ${icon}`} aria-hidden="true" /></div>
            <h3 className="tfe-empty__title">{title}</h3>
            {body && <p className="tfe-empty__body">{body}</p>}
            {children && <div className="tfe-empty__action">{children}</div>}
        </div>
    );
}

/**
 * A page that is a list of records, on DashboardPage: the kit's table in the
 * one card, its filters in the side panel, search on the toolbar, and what
 * can be done with a record on the toolbar once its row is picked. With
 * `card` the toolbar also offers a card view, for records that are pictures.
 *
 * @param {string}    label       names the list
 * @param {Array}     rows, {Array} columns   (AdminRecordTable's)
 * @param {Function}  [record]    (row) => { label, actions } for the picked row; an action's href is a PATH
 * @param {Function}  [card]      (row) => AccentCard props; adds the card view. With an `href` the card is a link instead of a pick
 * @param {'table'|'cards'} [view] the view it opens in
 * @param {object}    [extraView] one more view: { value, icon, label, render }
 * @param {Array}     [figures], {object} [search], {Array} [filters], {Array} [actions]
 * @param {object}    [pages]     a Laravel paginator, {Function} [onPage]
 * @param {object}    empty       { icon, title, body }
 * @param {ReactNode} [before]    above the list, inside the card
 * @param {ReactNode} [children]  dialogs
 * The rest (hero, panel, cardTitle) goes to DashboardPage.
 */
export default function RecordsPage({
    hero, label, rows, columns, record, card, view: firstView = 'table', figures, search, filters, actions,
    panel, pages, onPage, empty, before, cardTitle, cardDescription, rowId, extraView, children,
}) {
    const [view, setView] = useState(firstView);
    const modes = [VIEWS[0], card && VIEWS[1], extraView].filter(Boolean);
    const pick = useRowSelection(rows, record || (() => ({})), rowId ? { rowId } : {});
    const [table, setTable] = useState(null);
    const width = useWidth(table);
    const nothing = <EmptyRecords {...empty} />;
    const paged = pages && pages.last_page > 1;

    return (
        <>
            <DashboardPage
                hero={hero}
                summary={figures && <Figures items={figures} />}
                panel={panel}
                toolbar={{
                    search,
                    filters,
                    actions,
                    view: modes.length > 1 && rows.length ? { modes, current: view, onChange: setView } : undefined,
                    selection: record ? pick.selection : null,
                }}
                card={{
                    title: cardTitle,
                    description: cardDescription,
                    flush: true,
                    footer: paged && (
                        <div className="tfe-kit-pages">
                            <AdminPagination currentPage={pages.current_page} pageSize={pages.per_page} totalItems={pages.total} onPageChange={onPage} />
                        </div>
                    ),
                }}
            >
                {before && <div className="dash-pad">{before}</div>}
                {extraView && view === extraView.value && rows.length > 0 ? (
                    <div className="dash-pad">{extraView.render()}</div>
                ) : card && view === 'cards' && rows.length > 0 ? (
                    <div className="dash-cards dash-pad">
                        {rows.map((row) => {
                            const id = pick.table.rowId(row);
                            const shown = card(row);
                            // A card with an address opens it; the rest are picked.
                            if (shown.href) return <AccentCard key={id} LinkComponent={Link} {...shown} />;
                            const picked = pick.table.selectedId === id;
                            const toggle = () => pick.table.onSelect(picked ? null : id);
                            return (
                                <AccentCard
                                    key={id}
                                    LinkComponent="div"
                                    {...shown}
                                    {...(record && {
                                        role: 'button',
                                        tabIndex: 0,
                                        'aria-pressed': picked,
                                        className: picked ? 'is-picked' : '',
                                        onClick: toggle,
                                        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } },
                                    })}
                                />
                            );
                        })}
                    </div>
                ) : (
                    <div ref={setTable}>
                        <AdminRecordTable
                            {...(record ? pick.table : { rowId })}
                            label={label}
                            rows={rows}
                            columns={fitColumns(columns, width)}
                            details={false}
                            empty={nothing}
                        />
                    </div>
                )}
            </DashboardPage>
            {children}
        </>
    );
}

/** An element's width in rem, kept up to date; null until it is measured. Kit candidate: the table fitting its own columns. */
function useWidth(element) {
    const [width, setWidth] = useState(null);
    useLayoutEffect(() => {
        if (!element) return undefined;
        const measure = () => setWidth(element.clientWidth / parseFloat(getComputedStyle(document.documentElement).fontSize));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);
    return width;
}

/** A record's name with a second line under it, for a table's first column. */
export function NameCell({ name, sub, image, icon }) {
    return (
        <span className="dash-name">
            {(image || icon) && (
                <span className="dash-name__pic">
                    {image ? <img src={image} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <i className={`fas ${icon}`} aria-hidden="true" />}
                </span>
            )}
            <span className="dash-name__text">
                <span>{name}</span>
                {sub && <small>{sub}</small>}
            </span>
        </span>
    );
}

export const Pill = ({ tone = 'info', children }) => <span className={`tfe-pill tfe-pill--${tone}`}>{children}</span>;
