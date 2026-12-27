import React, { createContext, useContext, useMemo, useState } from 'react';

/** The sidebar item of the page on screen: KitShell publishes it, Back and the default side panel read it. */
const ActiveNavContext = createContext({ item: null, setItem: () => {} });

export function ActiveNavProvider({ children }) {
    const [item, setItem] = useState(null);
    const value = useMemo(() => ({ item, setItem }), [item]);
    return <ActiveNavContext.Provider value={value}>{children}</ActiveNavContext.Provider>;
}

export const useActiveNav = () => useContext(ActiveNavContext);
