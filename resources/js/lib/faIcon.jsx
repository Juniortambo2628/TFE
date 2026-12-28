import React from 'react';

/** A Font Awesome class as the component the OKJT kit expects. */
const FA_ICONS = new Map();
export function faIcon(className) {
    // One component per class, so a re-render never swaps the icon's type.
    if (FA_ICONS.has(className)) return FA_ICONS.get(className);
    function FaIcon({ className: extra = '' }) {
        return <i className={`${className} tfe-kit-fa ${extra}`} aria-hidden="true" />;
    }
    FaIcon.displayName = `FaIcon(${className})`;
    FA_ICONS.set(className, FaIcon);
    return FaIcon;
}
