import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';

/**
 * A list the server searches, filters and pages, with all of it in the
 * address: a filtered list can be shared, and Back returns to it.
 *
 *   const list = useListQuery('admin.news.index', filters);
 *   <RecordsPage search={list.search} pages={news} onPage={list.page} … />
 *   list.set({ role: 'fan' })   // back to page 1; 'all', '' and null are left out
 *
 * @param {string} routeName
 * @param {object} filters   what the server says is applied now ({ search, … })
 */
export default function useListQuery(routeName, filters) {
    const applied = filters && !Array.isArray(filters) ? filters : {}; // PHP sends an empty map as []
    const [text, setText] = useState(applied.search || '');

    const visit = (changes) => {
        const query = { ...applied, search: text, ...changes };
        router.get(route(routeName), Object.fromEntries(Object.entries(query).filter(([, v]) => v && v !== 'all')), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    // Search as you type, once the typing pauses.
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    const latest = useRef(visit);
    latest.current = visit;
    const onSearch = (value) => {
        setText(value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => latest.current({ search: value }), 300);
    };
    // A search arriving in the address (the header's search, Back) fills the box.
    useEffect(() => { setText(applied.search || ''); }, [applied.search]);

    return {
        search: { value: text, onChange: onSearch },
        set: visit,
        page: (page) => visit({ page }),
    };
}
