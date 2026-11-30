import { useSyncExternalStore } from 'react';

/** A value outside React's state, set at once and told to whoever reads it (`useStore`). */
export interface Store<T> {
    get: () => T;
    set: (change: T | ((was: T) => T)) => void;
    subscribe: (listener: () => void) => () => void;
}

/**
 * A value that changes often (a pointer over the canvas, the canvas's pan) kept out of a page's
 * state: what reads it is drawn again when it changes, and nothing else on the page is.
 */
export const createStore = <T>(initial: T): Store<T> => {
    let value = initial;
    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set: (change) => {
            const next = (typeof change === 'function') ? (change as (was: T) => T)(value) : change;

            if (Object.is(next, value)) return;

            value = next;
            listeners.forEach(listener => listener());
        },
        subscribe: (listener) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },
    };
};

/** The store's value, or what `select` reads of it: drawn again when that changes. */
export const useStore = <T, S = T>(store: Store<T>, select?: (value: T) => S): S => useSyncExternalStore(store.subscribe, () => (select ? select(store.get()) : store.get() as unknown as S));
