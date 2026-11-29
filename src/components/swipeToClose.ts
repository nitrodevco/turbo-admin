import { type RefObject, useEffect, useRef } from 'react';

/**
 * Let go further down than this share of its height, or than `FAR` pixels if that comes first, the
 * sheet closes: a tall sheet needs no longer a pull than a short one.
 */
const SHARE = 0.25;
const FAR = 120;

/**
 * A flick down faster than `FLICK` (pixels a millisecond) closes it however short the pull, when it
 * went `FLICK_LEAST` pixels (a tap that slid a little is no flick) and the finger was still moving
 * within `FLICK_WITHIN_MS` of lifting (held still first, it was a pull).
 */
const FLICK = 0.5;
const FLICK_LEAST = 24;
const FLICK_WITHIN_MS = 100;

/**
 * The `query` for a sheet that sits on a phone's bottom edge but opens in the middle of a bigger
 * screen (`sm:m-auto`): below Tailwind's `sm`.
 */
export const BELOW_SM = '(width < 40rem)';

/** How long the sheet takes to slide away once let go. */
const LEAVE_MS = 180;

/**
 * Whether the touch landed in something scrolled down from its top (the sheet included): pulled
 * down, that scrolls back up instead. A sheet's pinned top, marked `data-sheet-handle`, is never
 * scrolled itself, so a pull on it moves the sheet however far down what is under it is.
 */
const scrolledWithin = (target: EventTarget | null, sheet: HTMLElement) => {
    const from = target instanceof Element ? target : null;

    if (from?.closest('[data-sheet-handle]'))
        return false;

    for (let at = from; at; at = at.parentElement) {
        if (at.scrollTop > 0)
            return true;

        if (at === sheet)
            break;
    }

    return false;
};

/**
 * Lets a sheet risen from a phone's bottom edge be pulled back down, as its handle says it can: it
 * follows the finger, and let go far or fast enough it slides away and `onClose` runs; otherwise
 * it springs back. A pull starts only where nothing under the finger is scrolled down, so pulling
 * down a scrolled list scrolls it back up first. With `query`, only while the media query holds:
 * where the sheet sits on the bottom edge rather than in the middle of a bigger screen.
 */
export const useSwipeToClose = (ref: RefObject<HTMLDialogElement | null>, onClose: () => void, query?: string) => {
    const close = useRef(onClose);

    useEffect(() => {
        close.current = onClose;
    });

    useEffect(() => {
        const sheet = ref.current;

        if (!sheet)
            return;

        const edge = query ? window.matchMedia(query) : undefined;
        let start: { x: number; y: number } | undefined;
        let pulling = false;
        let pulled = 0;
        let last = { y: 0, time: 0 };
        let speed = 0;
        let leaving = 0;

        // `translate`, not `transform`: the sheet's rising animation holds `transform` once it is done.
        const place = (y: number, transition = '') => {
            sheet.style.transition = transition;
            sheet.style.translate = y ? `0 ${y}px` : '';
        };

        const begin = (event: TouchEvent) => {
            start = undefined;
            pulling = false;

            const touch = event.touches[0];

            if (event.touches.length !== 1 || !touch || leaving || (edge && !edge.matches))
                return;

            const rect = sheet.getBoundingClientRect();

            // A touch on the dim around the sheet is a tap that closes it, not a pull.
            if (touch.clientY < rect.top || touch.clientX < rect.left || touch.clientX > rect.right || scrolledWithin(event.target, sheet))
                return;

            start = { x: touch.clientX, y: touch.clientY };
            last = { y: touch.clientY, time: event.timeStamp };
            speed = 0;
            pulled = 0;
        };

        const move = (event: TouchEvent) => {
            const touch = event.touches[0];

            if (!start || !touch)
                return;

            const down = touch.clientY - start.y;

            if (!pulling) {
                const across = Math.abs(touch.clientX - start.x);

                if (!down && !across)
                    return;

                // Up is the sheet's own scrolling, and sideways a row's: leave them be.
                if (down <= 0 || across > down) {
                    start = undefined;

                    return;
                }

                pulling = true;
            }

            // Decided on the first move, while it can still be held: a scroll once begun cannot be.
            if (event.cancelable)
                event.preventDefault();

            const elapsed = event.timeStamp - last.time;

            if (elapsed > 0)
                speed = (touch.clientY - last.y) / elapsed;

            last = { y: touch.clientY, time: event.timeStamp };
            pulled = Math.max(0, down);
            place(pulled, 'none');
        };

        const end = (event: TouchEvent) => {
            const wasPulling = pulling;

            start = undefined;
            pulling = false;

            if (!wasPulling)
                return;

            const flicked = speed > FLICK && pulled >= FLICK_LEAST && event.timeStamp - last.time <= FLICK_WITHIN_MS;

            if (!flicked && pulled <= Math.min(FAR, sheet.offsetHeight * SHARE)) {
                place(0, 'translate 0.2s ease-out');

                return;
            }

            place(sheet.offsetHeight, `translate ${LEAVE_MS}ms ease-in`);
            leaving = window.setTimeout(() => {
                leaving = 0;
                close.current();
            }, LEAVE_MS);
        };

        // However it closed (pulled down, Escape, a place picked), it opens next time where it should.
        const reset = () => {
            window.clearTimeout(leaving);
            leaving = 0;
            start = undefined;
            pulling = false;
            place(0);
        };

        sheet.addEventListener('touchstart', begin, { passive: true });
        sheet.addEventListener('touchmove', move, { passive: false });
        sheet.addEventListener('touchend', end);
        sheet.addEventListener('touchcancel', end);
        sheet.addEventListener('close', reset);

        return () => {
            sheet.removeEventListener('touchstart', begin);
            sheet.removeEventListener('touchmove', move);
            sheet.removeEventListener('touchend', end);
            sheet.removeEventListener('touchcancel', end);
            sheet.removeEventListener('close', reset);
            window.clearTimeout(leaving);
        };
    }, [ ref, query ]);
};
