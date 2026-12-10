import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { createStore, useStore } from '#/lib/store';

/**
 * The only zooms the canvas rests on, as the client's room only rests on its own
 * (`RoomDesktop.ROOM_ZOOM_SCALES`: powers of two), with a quarter for a phone's canvas. The client
 * draws its pixels on whole screen pixels; at a power of two each lands on a block of them (or
 * halves cleanly), where any zoom between resamples them to a blur.
 */
export const ZOOM_STEPS = [ 0.25, 0.5, 1, 2, 4, 8 ];

/** How far a wheel or a pinch leans, in powers of two, before the canvas goes to the next zoom: one notch of a mouse wheel. */
const LEAN_PER_STEP = 0.3;

/** A lean older than this is forgotten: a nudge now and one later are not one zoom. */
const LEAN_FORGET_MS = 400;

/** The step after `zoom` in (1) or out (-1), or none past the last. */
export const zoomStep = (zoom: number, direction: 1 | -1) => (direction > 0 ? ZOOM_STEPS.find(step => step > zoom + 0.001) : ZOOM_STEPS.findLast(step => step < zoom - 0.001));

/** The step nearest `zoom`, by powers of two. */
const nearestStep = (zoom: number) => ZOOM_STEPS.reduce((best, step) => (Math.abs(Math.log2(step / zoom)) < Math.abs(Math.log2(best / zoom)) ? step : best));

/** The largest step at most `zoom`: what fits shows at, else the smallest. */
const stepWithin = (zoom: number) => ZOOM_STEPS.findLast(step => step <= zoom + 0.001) ?? ZOOM_STEPS[0]!;

/** Space around what is fitted into the canvas. */
const ROOM = 32;

/** The canvas's view: how big what it draws is, and where (its top left, in the canvas's pixels). */
export interface CanvasView {
    zoom: number;
    pan: { x: number; y: number };
}

/** Where the board was on the screen (the canvas's pixels) when a zoom step was taken, and the view then. */
export interface ZoomedFrom {
    left: number;
    top: number;
    width: number;
    view: CanvasView;
}

/** How a size is fitted: at most this zoom and at least that one (though it does not fit at it), and centred or across the canvas from the top. */
interface FitOptions {
    most?: number;
    least?: number;
    top?: boolean;
}

/** What a zoom picked in the menu or by a key does. */
export type ZoomAction = 'in' | 'out' | 'fit' | number;

/**
 * The studio canvas's view, as nitro-studio's editor keeps it: a zoom (one of `ZOOM_STEPS`) and the
 * pan of what is drawn. `content` is the layer drawn at the pan; inside it, the element marked
 * `data-canvas-origin` (a window's board, the skins' board) is what the zoom scales, so a zoom keeps
 * the point under the pointer - or the canvas's middle - where it is. `fit` puts a size (in its own
 * pixels) in the canvas at the largest step it fits at: centred, or across it from the top for a tall one.
 *
 * The view is kept out of the page's state: the canvas draws it (`useCanvasViewState`), and what
 * reads the zoom (`useCanvasZoom`) is drawn again only when the zoom changes, so a pan - a pointer
 * move at a time - redraws the canvas alone, never the panes around it.
 */
export const useCanvasView = () => {
    const [ store ] = useState(() => createStore<CanvasView>({ zoom: 1, pan: { x: 0, y: 0 } }));
    const viewport = useRef<HTMLDivElement | null>(null);
    const content = useRef<HTMLDivElement | null>(null);
    // The view last drawn (the canvas marks it as it draws): what a fit's view is compared with, to know it was not moved since.
    const drawn = useRef(store.get());
    // The last fit, and the view it made: while the view is still that one, the canvas resized fits again.
    const fitted = useRef<{ size: { width: number; height: number }; options: FitOptions; view: CanvasView } | null>(null);
    // How far the wheel or a pinch has leant toward another zoom (powers of two, out below 0), and when it last did.
    const lean = useRef({ by: 0, at: 0 });
    // Where the board was on the screen as a zoom step was taken (the canvas animates from there), until the canvas has drawn it.
    const zoomedFrom = useRef<ZoomedFrom | null>(null);
    const setView = store.set;

    /**
     * Where the scaled element's (0, 0) is drawn past the pan (a board's name over the window), in screen pixels: measured
     * against what is drawn, its scale while a zoom step animates taken out.
     */
    const offset = useCallback(() => {
        const element = content.current;
        const outer = element?.getBoundingClientRect();
        const origin = element?.querySelector<HTMLElement>('[data-canvas-origin]')?.getBoundingClientRect();
        const scale = (outer && element?.offsetWidth) ? outer.width / element.offsetWidth : 1;

        return outer && origin ? { x: (origin.left - outer.left) / scale, y: (origin.top - outer.top) / scale } : { x: 0, y: 0 };
    }, []);

    /**
     * Zoomed to `zoom` (or what it makes of the zoom drawn), as the nearest step, the point `at` (client pixels; the canvas's
     * middle by default) staying where it is, on a whole pixel.
     */
    const zoomTo = useCallback((zoom: number | ((was: number) => number), at?: { x: number; y: number }) => {
        const box = viewport.current?.getBoundingClientRect();

        if (!box) return;

        const shift = offset();
        const point = at ? { x: at.x - box.left, y: at.y - box.top } : { x: box.width / 2, y: box.height / 2 };
        // The board as it looks now, a zoom animating included.
        const board = content.current?.querySelector<HTMLElement>('[data-canvas-origin]')?.getBoundingClientRect();

        setView((was) => {
            const next = nearestStep(typeof zoom === 'function' ? zoom(was.zoom) : zoom);

            if (next === was.zoom) return was;

            zoomedFrom.current = board ? { left: board.left - box.left, top: board.top - box.top, width: board.width, view: was } : null;

            const origin = { x: was.pan.x + shift.x, y: was.pan.y + shift.y };
            const world = { x: (point.x - origin.x) / was.zoom, y: (point.y - origin.y) / was.zoom };

            return { zoom: next, pan: { x: Math.round(point.x - (world.x * next) - shift.x), y: Math.round(point.y - (world.y * next) - shift.y) } };
        });
    }, [ offset, setView ]);

    /**
     * A wheel's or a pinch's zoom, by `factor` (a continuous one): leant toward the next step until it has gone far enough,
     * then a step at a time, so the canvas never rests between two.
     */
    const zoomBy = useCallback((factor: number, at?: { x: number; y: number }) => {
        const now = performance.now();
        const by = ((now - lean.current.at > LEAN_FORGET_MS) ? 0 : lean.current.by) + Math.log2(factor);

        lean.current = { by, at: now };

        if (Math.abs(by) < LEAN_PER_STEP) return;

        lean.current = { by: 0, at: now };
        zoomTo(was => zoomStep(was, by > 0 ? 1 : -1) ?? was, at);
    }, [ zoomTo ]);

    const fit = useCallback((size: { width: number; height: number }, options: FitOptions = {}) => {
        const { most = 1, least = 0, top = false } = options;
        const box = viewport.current?.getBoundingClientRect();

        if (!box?.width || !box.height) return false;

        const shift = offset();
        const zoom = Math.max(least, stepWithin(Math.min(most, (box.width - (ROOM * 2)) / size.width, top ? Infinity : (box.height - (ROOM * 2) - shift.y) / size.height)));
        const next = { zoom, pan: { x: Math.round(((box.width - (size.width * zoom)) / 2) - shift.x), y: Math.round(top ? ROOM : ((box.height - (size.height * zoom) + shift.y) / 2) - shift.y) } };

        fitted.current = { size, options, view: next };
        setView(next);

        return true;
    }, [ offset, setView ]);

    /** Whether the view is still the one the last fit made: not moved or zoomed since. */
    const isFitted = useCallback(() => {
        const last = fitted.current;
        const now = drawn.current;

        return !!last && (now.zoom === last.view.zoom) && (now.pan.x === last.view.pan.x) && (now.pan.y === last.view.pan.y);
    }, []);

    /** The canvas resized: fitted again, unless the view was moved or zoomed since it was fitted. */
    const refit = useCallback(() => {
        if (isFitted()) fit(fitted.current!.size, fitted.current!.options);
    }, [ fit, isFitted ]);

    // One object from render to render: what holds it in an effect's list runs that effect again for a change, not each render.
    return useMemo(() => ({ store, getView: store.get, setView, drawnRef: drawn, zoomedFromRef: zoomedFrom, viewport, content, zoomTo, zoomBy, fit, isFitted, refit }), [ store, setView, zoomTo, zoomBy, fit, isFitted, refit ]);
};

export type CanvasViewState = ReturnType<typeof useCanvasView>;

/** The whole view, for the canvas that draws it: marked drawn once it is on the page. */
export const useCanvasViewState = (canvas: CanvasViewState) => {
    const view = useStore(canvas.store);
    const { drawnRef } = canvas;

    useLayoutEffect(() => {
        drawnRef.current = view;
    }, [ drawnRef, view ]);

    return view;
};

/** The zoom alone: what reads it is drawn again when it changes, not at each pan. */
export const useCanvasZoom = (canvas: CanvasViewState) => useStore(canvas.store, view => view.zoom);
