import { useSyncExternalStore } from 'react';

const NARROW = '(max-width: 639.98px)';
const subscribe = (changed) => {
    const query = window.matchMedia(NARROW);
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
};

/** Whether the screen is a phone's width: for picking the phone's own screenshot. */
export function useNarrow() {
    return useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches, () => false);
}
