import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { cx } from '#/lib/cx';

import { type CanvasViewState, useCanvasViewState } from './zoom';

/** How long a zoom step is animated, as the client's room crosses one doubling (`RoomDesktop.getZoomAnimationStep`). */
const ZOOM_ANIMATION_MS = 120;

/** The dots' spacing at a zoom. */
const dotsAt = (zoom: number) => Math.max(8, 20 * zoom);

/** Whether a key went to a field rather than the canvas. */
const typing = (target: EventTarget | null) => (target instanceof Element) && !!target.closest('input, textarea, select, [contenteditable]');

/** A press that moves less than this (screen pixels) is a click, not a drag of the canvas. */
const CLICK_SLOP_PX = 3;

/**
 * The studio's canvas, as nitro-studio's template editor's: an endless dotted space what is drawn
 * sits in, moved and zoomed as a design tool's is. The wheel moves it (Shift sideways), Ctrl+wheel
 * or a pinch zooms at the pointer, a fixed zoom at a time (`ZOOM_STEPS`, so the client's pixels stay
 * sharp); a drag on its empty space moves it, and so does a drag with the right or the middle
 * button, or with Space held, anywhere on it - over a window's board too - as one finger on empty
 * space does and two fingers pinch. The dots move and scale with it. What is drawn (`children`) sits
 * at the pan and draws itself at the zoom; a window's board, marked `data-canvas-solid`, takes its
 * own presses. A click on empty space (a press let go where it began) is `onEmptyClick`: what is
 * picked let go. The right button let go where it was pressed asks for the menu there (a
 * `contextmenu` event on what was pressed), so the menu opens on a click and never on a drag.
 * `covered` is a canvas something else is drawn over (the studio's welcome): it takes no press, wheel
 * or key until it is uncovered, and what it draws stays as it is.
 */
export const CanvasViewport = ({ canvas, children, className, covered, onEmptyClick }: { canvas: CanvasViewState; children: ReactNode; className?: string; covered?: boolean; onEmptyClick?: () => void }) => {
    const { setView, getView, viewport, content, zoomBy, refit, zoomedFromRef } = canvas;
    // Drawn again at each pan, with the same children: what is on the canvas is not drawn again for it.
    const view = useCanvasViewState(canvas);

    // A zoom step animated as the client's room zooms: what is drawn is laid out at the new zoom (where it rests, sharp), then
    // moved and scaled on the screen from where the board was - mid-way through the last step's, for a quick run of them - to
    // there. The browser runs it: nothing is drawn again for it. None where the system asks for less motion.
    useLayoutEffect(() => {
        const from = zoomedFromRef.current;

        zoomedFromRef.current = null;

        const element = content.current;
        const port = viewport.current;
        const board = element?.querySelector<HTMLElement>('[data-canvas-origin]');

        if (!from || !element || !port || !board || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        element.getAnimations().forEach(animation => animation.cancel());

        const box = port.getBoundingClientRect();
        const now = board.getBoundingClientRect();
        const scale = from.width / now.width;

        if (!Number.isFinite(scale) || (scale <= 0)) return;

        // The board's corner inside what is drawn, put where it was on the screen and scaled to the size it was.
        const corner = { x: now.left - box.left - view.pan.x, y: now.top - box.top - view.pan.y };
        const timing = { duration: ZOOM_ANIMATION_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

        element.animate([ { transform: `translate(${from.left - (corner.x * scale)}px, ${from.top - (corner.y * scale)}px) scale(${scale})` }, { transform: `translate(${view.pan.x}px, ${view.pan.y}px)` } ], timing);
        port.animate([
            { backgroundSize: `${dotsAt(from.view.zoom)}px ${dotsAt(from.view.zoom)}px`, backgroundPosition: `${from.view.pan.x}px ${from.view.pan.y}px` },
            { backgroundSize: `${dotsAt(view.zoom)}px ${dotsAt(view.zoom)}px`, backgroundPosition: `${view.pan.x}px ${view.pan.y}px` },
        ], timing);
    }, [ view, zoomedFromRef, content, viewport ]);
    const [ spaceHeld, setSpaceHeld ] = useState(false);
    const [ panning, setPanning ] = useState(false);
    // The fingers on the canvas, by pointer: two of them pinch.
    const touches = useRef(new Map<number, { x: number; y: number }>());
    // The right button was pressed on the canvas: the browser's own `contextmenu` for that press (at the press on some
    // systems, at the release on others) is not the canvas's, which asks for its menu itself once it knows it was no drag.
    const rightPress = useRef(false);

    // Space held: the hand, for as long as it is.
    useEffect(() => {
        const down = (event: KeyboardEvent) => {
            if (event.code !== 'Space' || typing(event.target) || viewport.current?.inert || document.querySelector('dialog[open]')) return;

            event.preventDefault();
            setSpaceHeld(true);
        };
        const up = (event: KeyboardEvent) => {
            if (event.code === 'Space') setSpaceHeld(false);
        };
        const away = () => setSpaceHeld(false);

        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', away);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', away);
        };
    }, [ viewport ]);

    // A fitted view stays fitted as the canvas resizes (the page settling, the window resized), until it is moved.
    useEffect(() => {
        const element = viewport.current;

        if (!element) return;

        const observer = new ResizeObserver(() => refit());

        observer.observe(element);

        return () => observer.disconnect();
    }, [ viewport, refit ]);

    // The wheel: moves the canvas, or with Ctrl (a trackpad's pinch is one) zooms at the pointer, a step per notch of a
    // mouse wheel (a pixel notch is 100, a line notch 3). Not passive, so the page does not scroll.
    useEffect(() => {
        const element = viewport.current;

        if (!element) return;

        const wheel = (event: WheelEvent) => {
            event.preventDefault();

            const scale = event.deltaMode === 1 ? 16 : 1;

            if (event.ctrlKey || event.metaKey) {
                zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.1 : 0.0025)), { x: event.clientX, y: event.clientY });

                return;
            }

            const dx = (event.shiftKey ? event.deltaY : event.deltaX) * scale;
            const dy = (event.shiftKey ? 0 : event.deltaY) * scale;

            setView(was => ({ ...was, pan: { x: was.pan.x - dx, y: was.pan.y - dy } }));
        };

        element.addEventListener('wheel', wheel, { passive: false });

        return () => element.removeEventListener('wheel', wheel);
    }, [ viewport, setView, zoomBy ]);

    // The fingers are followed wherever they go, for a pinch begun on the canvas.
    useEffect(() => {
        const move = (event: PointerEvent) => {
            if (touches.current.has(event.pointerId)) touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        };
        const up = (event: PointerEvent) => touches.current.delete(event.pointerId);

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);

        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        };
    }, []);

    /** The canvas moved as the pointer drags, until it is let go; let go where it was pressed, it was a click (`onClick`). */
    const drag = (event: ReactPointerEvent<HTMLDivElement>, onClick?: (pointer: PointerEvent) => void) => {
        const start = { x: event.clientX, y: event.clientY };
        const from = getView().pan;
        const id = event.pointerId;
        let moved = false;

        event.preventDefault();

        const move = (pointer: PointerEvent) => {
            if (pointer.pointerId !== id || touches.current.size >= 2) return;

            const dx = pointer.clientX - start.x;
            const dy = pointer.clientY - start.y;

            if (!moved && (Math.abs(dx) < CLICK_SLOP_PX) && (Math.abs(dy) < CLICK_SLOP_PX)) return;

            if (!moved) setPanning(true);

            moved = true;
            setView(was => ({ ...was, pan: { x: from.x + dx, y: from.y + dy } }));
        };
        const up = (pointer: PointerEvent) => {
            if (pointer.pointerId !== id) return;

            setPanning(false);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);

            if (!moved && (pointer.type === 'pointerup')) onClick?.(pointer);
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };

    /** Two fingers: the canvas zoomed as they spread or pinch, and moved as they move - what was between them stays between them. */
    const pinch = () => {
        const measure = () => {
            const [ a, b ] = [ ...touches.current.values() ];

            return { middle: { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 }, distance: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)) };
        };
        let last = measure();

        setPanning(true);

        const move = () => {
            if (touches.current.size < 2) return;

            const now = measure();

            zoomBy(now.distance / last.distance, now.middle);
            setView(was => ({ ...was, pan: { x: was.pan.x + now.middle.x - last.middle.x, y: was.pan.y + now.middle.y - last.middle.y } }));
            last = now;
        };
        const up = () => {
            if (touches.current.size >= 2) return;

            setPanning(false);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };

    // Before what is drawn sees the press: the right or the middle button, or Space, moves the canvas anywhere, a second
    // finger pinches.
    const onPointerDownCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
        rightPress.current = false;

        if (event.pointerType === 'touch') {
            touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

            if (touches.current.size === 2) {
                event.preventDefault();
                event.stopPropagation();
                pinch();
            }

            return;
        }

        if ((event.button === 1) || (event.button === 0 && spaceHeld)) {
            event.stopPropagation();
            drag(event);

            return;
        }

        // The right button: a drag moves the canvas; let go where it was pressed, it asks for the menu of what it pressed.
        // The press itself goes on to the page (nothing drawn takes a right press), so a menu left open closes on it.
        if ((event.button === 2) && !typing(event.target)) {
            const pressed = event.target as Element;

            rightPress.current = true;
            drag(event, (pointer) => {
                // What was pressed may be gone by now (the name of the element pointed at, taken away as the press closed a menu): what is there then.
                const target = pressed.isConnected ? pressed : document.elementFromPoint(pointer.clientX, pointer.clientY);

                if (target && viewport.current?.contains(target)) target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: pointer.clientX, clientY: pointer.clientY }));
            });
        }
    };

    // The browser's own menu event for a right press the canvas took: dropped, whichever end of the press it comes at.
    const onContextMenuCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
        if (!event.nativeEvent.isTrusted || !rightPress.current) return;

        rightPress.current = false;
        event.preventDefault();
        event.stopPropagation();
    };

    // A press on empty space - not on a window's board (`data-canvas-solid`) or a control - moves the canvas, as on any map;
    // a click there lets go of what is picked.
    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || (event.target as HTMLElement).closest('[data-canvas-solid], button, a, input, textarea, select, label')) return;

        event.stopPropagation();
        drag(event, onEmptyClick);
    };

    const dots = dotsAt(view.zoom);

    return (
        <div
            ref={viewport}
            inert={covered}
            className={cx('relative h-full w-full touch-none overflow-hidden bg-[#e9e9ec] outline-none select-none dark:bg-[#141417]', (spaceHeld || panning) && (panning ? 'cursor-grabbing' : 'cursor-grab'), className)}
            style={{
                backgroundImage: 'radial-gradient(circle, rgba(120,120,135,0.28) 1px, transparent 1.2px)',
                backgroundSize: `${dots}px ${dots}px`,
                backgroundPosition: `${view.pan.x}px ${view.pan.y}px`,
            }}
            onPointerDownCapture={onPointerDownCapture}
            onPointerDown={onPointerDown}
            onContextMenuCapture={onContextMenuCapture}
            onAuxClick={event => event.preventDefault()}
        >
            <div ref={content} className="absolute top-0 left-0 w-max origin-top-left" style={{ transform: `translate(${view.pan.x}px, ${view.pan.y}px)` }}>
                {children}
            </div>
        </div>
    );
};
