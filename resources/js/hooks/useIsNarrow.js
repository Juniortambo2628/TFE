import { useEffect, useState } from 'react';

/** Below 1024px: where the kit swaps its side panel for chips under the header
 *  and the sidebar for a tab bar. Matches its `lg` breakpoint. */
const QUERY = '(max-width: 1023.98px)';

export default function useIsNarrow() {
    const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches);
    useEffect(() => {
        const mq = window.matchMedia?.(QUERY);
        if (!mq) return undefined;
        const on = () => setNarrow(mq.matches);
        on();
        mq.addEventListener?.('change', on);
        return () => mq.removeEventListener?.('change', on);
    }, []);
    return narrow;
}
