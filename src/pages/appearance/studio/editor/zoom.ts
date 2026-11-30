import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** How far the canvas zooms out and in (a pinch or the wheel goes anywhere between). */
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

/** The zooms a zoom in or out steps through, as nitro-studio's do. */
export const ZOOM_STEPS = [ 0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8 ];

/** The zooms the menu offers by name. */
export const MENU_ZOOMS = [ 0.25, 0.5, 1, 2, 4 ];

/** The step after `zoom` in (1) or out (-1), or none past the last. */
export const zoomStep = (zoom: number, direction: 1 | -1) => (direction > 0 ? ZOOM_STEPS.find(step => step > zoom + 0.001) : ZOOM_STEPS.findLast(step => step < zoom - 0.001));

/** Space around what is fitted into the canvas. */
const ROOM = 32;

/** The canvas's view: how big what it draws is, and where (its top left, in the canvas's pixels). */
export interface CanvasView {
    zoom: number;
    pan: { x: number; y: number };
}

/** How a size is fitted: at most this zoom, and centred or across the canvas from the top. */
interface FitOptions {
    most?: number;
    top?: boolean;
}

/** What a zoom picked in the menu or by a key does. */
export type ZoomAction = 'in' | 'out' | 'fit' | number;

const clamp = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/**
 * The studio canvas's view, as nitro-studio's editor keeps it: a zoom and the pan of what is drawn.
 * `content` is the layer drawn at the pan; inside it, the element marked `data-canvas-origin` (a
 * window's board, the skins' board) is what the zoom scales, so a zoom keeps the point under the
 * pointer - or the canvas's middle - where it is. `fit` puts a size (in its own pixels) in the
 * canvas: centred, or across it from the top for a tall one.
 */
export const useCanvasView = () => {
    const [ view, setView ] = useState<CanvasView>({ zoom: 1, pan: { x: 0, y: 0 } });
    const viewport = useRef<HTMLDivElement | null>(null);
    const content = useRef<HTMLDivElement | null>(null);
    // The view last drawn: where the origin was measured, which queued zooms count from.
    const drawn = useRef(view);
    // The last fit, and the view it made: while the view is still that one, the canvas resized fits again.
    const fitted = useRef<{ size: { width: number; height: number }; options: FitOptions; view: CanvasView } | null>(null);

    useLayoutEffect(() => {
        drawn.current = view;
    });

    /** Where the scaled element's (0, 0) is drawn past the pan (a board's name over the window), in screen pixels. */
    const offset = useCallback(() => {
        const box = viewport.current?.getBoundingClientRect();
        const origin = content.current?.querySelector<HTMLElement>('[data-canvas-origin]')?.getBoundingClientRect();

        return box && origin ? { x: origin.left - box.left - drawn.current.pan.x, y: origin.top - box.top - drawn.current.pan.y } : { x: 0, y: 0 };
    }, []);

    /** Zoomed to `zoom` (or what it makes of the zoom drawn), the point `at` (client pixels; the canvas's middle by default) staying where it is. */
    const zoomTo = useCallback((zoom: number | ((was: number) => number), at?: { x: number; y: number }) => {
        const box = viewport.current?.getBoundingClientRect();

        if (!box) return;

        const shift = offset();
        const point = at ? { x: at.x - box.left, y: at.y - box.top } : { x: box.width / 2, y: box.height / 2 };

        setView((was) => {
            const next = clamp(typeof zoom === 'function' ? zoom(was.zoom) : zoom);
            const origin = { x: was.pan.x + shift.x, y: was.pan.y + shift.y };
            const world = { x: (point.x - origin.x) / was.zoom, y: (point.y - origin.y) / was.zoom };

            return { zoom: next, pan: { x: point.x - (world.x * next) - shift.x, y: point.y - (world.y * next) - shift.y } };
        });
    }, [ offset ]);

    const fit = useCallback((size: { width: number; height: number }, options: FitOptions = {}) => {
        const { most = 1, top = false } = options;
        const box = viewport.current?.getBoundingClientRect();

        if (!box?.width || !box.height) return false;

        const shift = offset();
        const zoom = clamp(Math.min(most, (box.width - (ROOM * 2)) / size.width, top ? Infinity : (box.height - (ROOM * 2) - shift.y) / size.height));
        const next = { zoom, pan: { x: Math.round(((box.width - (size.width * zoom)) / 2) - shift.x), y: Math.round(top ? ROOM : ((box.height - (size.height * zoom) + shift.y) / 2) - shift.y) } };

        fitted.current = { size, options, view: next };
        setView(next);

        return true;
    }, [ offset ]);

    /** The canvas resized: fitted again, unless the view was moved or zoomed since it was fitted. */
    const refit = useCallback(() => {
        const last = fitted.current;
        const now = drawn.current;

        if (last && (now.zoom === last.view.zoom) && (now.pan.x === last.view.pan.x) && (now.pan.y === last.view.pan.y)) fit(last.size, last.options);
    }, [ fit ]);

    return { view, setView, viewport, content, zoomTo, fit, refit };
};

export type CanvasViewState = ReturnType<typeof useCanvasView>;
