import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A function that keeps its identity from render to render and calls the latest `fn`: a callback for
 * a memoised child (`memo`), which then draws again only when what it shows changes, not each time
 * its parent does. Called while rendering, it calls the `fn` of the last render committed.
 */
export const useStableCallback = <A extends unknown[], R>(fn: (...args: A) => R): ((...args: A) => R) => {
    const latest = useRef(fn);

    useLayoutEffect(() => {
        latest.current = fn;
    });

    return useCallback((...args: A) => latest.current(...args), []);
};
