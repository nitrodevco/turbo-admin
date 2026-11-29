import { useCallback, useRef, useState } from 'react';

/**
 * The size of an element, followed as it changes: put the ref on it. 0 by 0 until it is drawn, and
 * followed again if the element is swapped for another.
 */
export const useSize = () => {
    const [ size, setSize ] = useState({ width: 0, height: 0 });
    const observer = useRef<ResizeObserver | null>(null);
    const ref = useCallback((element: HTMLDivElement | null) => {
        observer.current?.disconnect();

        if (!element) return;

        observer.current = new ResizeObserver(([ entry ]) => setSize({ width: entry?.contentRect.width ?? 0, height: entry?.contentRect.height ?? 0 }));
        observer.current.observe(element);
    }, []);

    return [ size, ref ] as const;
};

/** The width of an element alone, followed as `useSize` follows it. */
export const useWidth = () => {
    const [ size, ref ] = useSize();

    return [ size.width, ref ] as const;
};
