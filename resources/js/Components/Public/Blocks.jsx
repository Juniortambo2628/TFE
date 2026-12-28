import React from 'react';
import { Check } from 'lucide-react';
import { Container, ImageCard, PillLink, SECTION_OFFSET, SectionHeading } from '@okjt/site';
import { actionPath } from '@/lib/siteKit';

/** What the middle of a public page is built from, in the site kit's shapes and colours. */

/** A named route's path; the kit's links take paths. */
export const to = (name, params) => route(name, params, false);

/** A config action (`planner`, `link:/x`, `route:x`, `section:x`) as a path. */
export const actionTo = (action) => actionPath(action, (name) => to(name));

export const CARD = 'rounded-[1.75rem] border border-line bg-surface';

/** One part of a page: a heading, then its content. */
export function Section({ id, eyebrow, title, text, actions, className = '', children }) {
    return (
        <section id={id} className={`${SECTION_OFFSET} py-12 lg:py-16 ${className}`}>
            <Container>
                {title && (
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <SectionHeading align="left" eyebrow={eyebrow} title={title} text={text} />
                        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
                    </div>
                )}
                {children && <div className={title ? 'mt-10' : ''}>{children}</div>}
            </Container>
        </section>
    );
}

const COLUMNS = { 2: 'md:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 xl:grid-cols-4' };

export function Grid({ columns = 3, className = '', children }) {
    return <div className={`grid grid-cols-1 gap-4 ${COLUMNS[columns]} ${className}`}>{children}</div>;
}

/** Photo cards from config `items`; one without a photo is a plain card with its icon. */
export function Cards({ items = [], columns = items.length === 4 ? 4 : 3 }) {
    return (
        <Grid columns={columns}>
            {items.map((it) => (it.image ? (
                <ImageCard key={it.title} image={it.image} title={it.title} titleClass="text-xl sm:text-2xl" text={it.text}>
                    {it.action && it.label && <div className="mt-5"><PillLink to={actionTo(it.action)} variant="glass" size="sm" arrow>{it.label}</PillLink></div>}
                </ImageCard>
            ) : (
                <article key={it.title} className={`${CARD} p-6 sm:p-7`}>
                    {it.icon && <i className={`${it.icon} text-xl text-accent`} aria-hidden="true"></i>}
                    <h3 className="mt-5 font-display text-2xl text-ink">{it.title}</h3>
                    {it.text && <p className="mt-2 text-sm leading-relaxed text-soft">{it.text}</p>}
                </article>
            )))}
        </Grid>
    );
}

/** A numbered run of steps that explains a flow; nothing in it is "current". */
export function Steps({ steps = [] }) {
    return (
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))]">
            {steps.map((step, i) => (
                <li key={step.title} className={`${CARD} p-6`}>
                    <span className="font-display text-4xl font-extralight text-accent" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
                    {step.text && <p className="mt-2 text-sm leading-relaxed text-soft">{step.text}</p>}
                </li>
            ))}
        </ol>
    );
}

export function Points({ points = [] }) {
    return (
        <ul className="space-y-3 text-sm text-body sm:text-base">
            {points.map((p) => <li key={p} className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />{p}</li>)}
        </ul>
    );
}

/** Nothing to show, and what to do about it. */
export function Empty({ icon, title, text, children }) {
    return (
        <div className="tfe-empty">
            <div className="tfe-empty__icon"><i className={icon} aria-hidden="true"></i></div>
            <div className="tfe-empty__title">{title}</div>
            {text && <div className="tfe-empty__body">{text}</div>}
            {children && <div className="tfe-empty__action">{children}</div>}
        </div>
    );
}

const CHIP = 'shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors';

/** One row of filters. `all` adds a first chip that clears it; picking the chosen one clears it too. */
export function ChipRow({ label, all, value, onPick, options }) {
    if (!options.length) return null;
    const chip = (key, text, on, pick) => (
        <button key={key} type="button" aria-pressed={on} onClick={pick} className={`${CHIP} ${on ? 'border-transparent bg-fill text-on-ink' : 'border-line-strong bg-transparent text-soft hover:text-ink'}`}>{text}</button>
    );
    return (
        <div role="group" aria-label={label} className="min-w-0 flex flex-col gap-2 md:flex-row md:items-baseline md:gap-4">
            <span className="w-28 shrink-0 text-xs font-semibold text-soft">{label}</span>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
                {all && chip('', all, !value, () => onPick(''))}
                {options.map((o) => chip(o.value, o.label, value === o.value, () => onPick(value === o.value ? '' : o.value)))}
            </div>
        </div>
    );
}

/** How many results, and a way to clear the filters. */
export function ResultsHead({ count, label, children }) {
    return (
        <div className="mb-6 mt-8 flex items-center justify-between gap-4">
            <p className="text-sm text-soft" aria-live="polite"><strong className="text-ink">{count}</strong> {label}</p>
            {children}
        </div>
    );
}
