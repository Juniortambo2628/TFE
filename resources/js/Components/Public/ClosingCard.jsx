import React from 'react';
import { usePage } from '@inertiajs/react';
import { Eyebrow, PillLink } from '@okjt/site';
import { ExpandCard, TITLE_APP, TITLE_XL } from '@okjt/site/studio';
import { assetPath } from '@/lib/assets';

/**
 * The last card on a public page: it straightens until it fills the screen.
 * `copy` is the page's `closing` wording; `primary` and `secondary` are paths.
 */
export default function ClosingCard({ copy, primary, secondary, image, large = false }) {
    const { publicImages } = usePage().props;
    return (
        <div className="tfe-closing-card">
            <ExpandCard length="160vh" image={assetPath(image || publicImages?.closing || '/assets/img/backdrops/night-stadium.jpg')}>
                <div>
                    {copy.eyebrow && <Eyebrow>{copy.eyebrow}</Eyebrow>}
                    <h2 className={`mt-4 max-w-4xl ${large ? TITLE_XL : TITLE_APP} text-ink`}>
                        {copy.title}{copy.accent && <span className="block text-accent">{copy.accent}</span>}
                    </h2>
                    {copy.text && <p className="mt-6 max-w-lg text-base leading-relaxed text-body sm:text-lg">{copy.text}</p>}
                    <div className="mt-8 flex flex-wrap gap-3">
                        {primary && <PillLink to={primary} variant="light" size="lg" arrow>{copy.primary}</PillLink>}
                        {secondary && copy.secondary && <PillLink to={secondary} variant="glass" size="lg">{copy.secondary}</PillLink>}
                    </div>
                </div>
            </ExpandCard>
        </div>
    );
}
