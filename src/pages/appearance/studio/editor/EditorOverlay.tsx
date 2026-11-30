import { type DragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';

import { cx } from '#/lib/cx';
import { type Store, useStore } from '#/lib/store';
import type { DesignBox } from '#/preview/DesignPreview';
import { dragged, type DragKind, unionOf } from '#/preview/VisualEditor';

import { kindColour } from './kinds';
import { type Picked, samePick } from './picked';

/** A press that moves less than this (screen pixels) is a click. */
const CLICK_SLOP_PX = 3;

/** A resize handle's side, in screen pixels: the same at every zoom. */
const HANDLE_PX = 9;

/** An edge this close (screen pixels) to another element's edge or centre snaps to it, a guide drawn along it. */
const SNAP_PX = 6;

/** How long after a drop the moved boxes are drawn where they were dropped, until the preview has drawn them there. */
const DROP_SETTLE_MS = 500;

/** How far the shade around a template set apart reaches (overlay pixels): past every edge of the area shown, which clips it. */
const SHADE_SPREAD = 2048;

/** The height of a name on the overlay (an element's chip, a template set apart's), in screen pixels. */
const LABEL_PX = 18;

/** What the drag of a palette entry carries. */
export const PALETTE_MIME = 'application/x-turbo-window-part';

/** One element drawn in the window, as the preview host says it (`boxes`). */
export interface BoxedElement {
    template: string;
    key: string;
    tag: string;
    name: string | null;
    tags: string[];
    rects: DesignBox[];
}

const HANDLES: { kind: DragKind; left: string; top: string; cursor: string }[] = [
    { kind: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
    { kind: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
    { kind: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
    { kind: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
    { kind: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
    { kind: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
    { kind: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
    { kind: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
];

/** The edges and centre of a box along one axis. */
const linesOf = (box: DesignBox, axis: 'x' | 'y') => (axis === 'x' ? [ box.x, box.x + (box.width / 2), box.x + box.width ] : [ box.y, box.y + (box.height / 2), box.y + box.height ]);

/** The smallest shift (within `within`) that puts one of `moving`'s lines on one of `others`', and the line. */
const snapAxis = (moving: DesignBox, others: readonly DesignBox[], axis: 'x' | 'y', within: number): { shift: number; at: number } | null => {
    let best: { shift: number; at: number } | null = null;

    for (const line of linesOf(moving, axis)) {
        for (const other of others) {
            for (const at of linesOf(other, axis)) {
                const shift = at - line;

                if ((Math.abs(shift) <= within) && (!best || (Math.abs(shift) < Math.abs(best.shift)))) best = { shift, at };
            }
        }
    }

    return best;
};

const holds = (box: DesignBox, x: number, y: number) => (x >= box.x) && (x <= box.x + box.width) && (y >= box.y) && (y <= box.y + box.height);

/** The element drawn under a point: the smallest box holding it, the innermost as the eye reads it. */
const elementAt = (elements: readonly BoxedElement[], x: number, y: number) => {
    let best: { element: BoxedElement; area: number } | null = null;

    for (const element of elements) {
        for (const box of element.rects) {
            const area = box.width * box.height;

            if (holds(box, x, y) && (!best || (area < best.area))) best = { element, area };
        }
    }

    return best?.element;
};

const centreOf = (box: DesignBox) => ({ x: box.x + (box.width / 2), y: box.y + (box.height / 2) });

/**
 * Where a template drawn inside the one shown is drawn: of the boxes of its root (one per copy, a grid's items each),
 * the first holding one of `at` (the point clicked, then the picked elements), else its first.
 */
const copyHolding = (elements: readonly BoxedElement[], template: string, at: readonly { x: number; y: number }[]) => {
    const roots = elements.find(element => (element.template === template) && (element.key === ''))?.rects ?? [];

    for (const point of at) {
        const box = roots.find(root => holds(root, point.x, point.y));

        if (box) return box;
    }

    return roots[0];
};

export interface Move {
    /** In the overlay's pixels, snapped to the other elements where `snapped` says so. */
    dx: number;
    dy: number;
    snapped: { x: boolean; y: boolean };
    done: boolean;
}

interface EditorOverlayProps {
    elements: readonly BoxedElement[];
    selected: readonly Picked[];
    /** The element pointed at, on the canvas or in Layers, outlined and named: a store, so a pointer move draws this overlay and Layers again, not the page. */
    hovered: Store<Picked | null>;
    /** The template the pick is in when it is another drawn inside the one shown (a part, a piece of the room screen): set apart, named, the rest shaded. */
    apart: { template: string; name: string } | null;
    /** The part of the desktop the board shows (overlay pixels): the window, or the whole desktop. */
    area: DesignBox;
    /** Screen pixels per overlay pixel (the preview's zoom): what is drawn over the window is drawn at the screen's scale. */
    scale: number;
    /** What debug drawing is on: every element's box, its name, its tags. */
    show: { rects: boolean; names: boolean; tags: boolean };
    snapToOthers: boolean;
    canEdit: boolean;
    /** A click: the element there picked by the client, `additive` (shift / ctrl) adding it to or taking it from the selection. */
    onPick: (x: number, y: number, additive: boolean) => void;
    /** The pointer over another element, or off them all. */
    onHover: (picked: Picked | null) => void;
    /** A right-click at a point of the screen: what is there picked first, unless it is picked already. */
    onMenu: (clientX: number, clientY: number) => void;
    /** A marquee drawn: the elements wholly inside it, `additive` keeping those picked. */
    onMarquee: (picked: Picked[], additive: boolean) => void;
    onMove: (move: Move) => void;
    /** The one picked element's handle dragged, in the overlay's pixels. */
    onResize: (kind: DragKind, dx: number, dy: number, done: boolean) => void;
    /** A palette entry dropped at a point. */
    onDrop: (kind: string, x: number, y: number) => void;
}

type Drag
    = | { mode: 'move'; x: number; y: number; moved: boolean; additive: boolean; from: DesignBox }
        | { mode: 'resize'; kind: DragKind; x: number; y: number; from: DesignBox }
        | { mode: 'marquee'; x: number; y: number; moved: boolean; additive: boolean };

/**
 * What an element is, on a tag over its outline, in its kind's colour (the accent's when picked), as nitro-studio names one;
 * inside its top where the area shown ends above it (the window itself), not over the board's own name.
 */
const ElementChip = ({ element, scale, picked, inside }: { element: BoxedElement; scale: number; picked: boolean; inside: boolean }) => (
    <span
        className={cx('absolute left-0 flex max-w-60 items-center gap-1 truncate px-1.5 py-px text-[10px] leading-4 font-semibold whitespace-nowrap text-white', inside ? 'top-0 origin-top-left rounded-b-[4px]' : 'bottom-full origin-bottom-left rounded-t-[4px]')}
        style={{ background: picked ? 'var(--color-accent-solid)' : kindColour(element.tag), color: picked ? 'var(--color-on-accent)' : undefined, transform: `scale(${1 / scale})` }}
    >
        {element.key === '' ? 'the window' : element.tag}
        {element.key !== '' && <span className="truncate font-normal opacity-85">{element.name ?? element.key}</span>}
    </span>
);

/**
 * The window editor over the preview: the element pointed at outlined and named, the picked ones
 * outlined (handles on one picked alone), dragged together to move them - snapped to the edges and
 * centres of the others, a guide drawn - a marquee drawn over empty space to pick what it holds, a
 * click to pick (shift or ctrl to add), a right-click for the menu, a palette entry dropped to add
 * it there, and the debug drawing (every box, names, tags). A pick in another template drawn inside
 * the one shown sets that template apart: the copy of it holding the pick outlined and named, the rest
 * of the window shaded. Outlines, handles and labels are drawn at the screen's scale, as crisp and as
 * big at 25% as at 200%.
 */
export const EditorOverlay = ({ elements, selected, hovered, apart, area, scale, show, snapToOthers, canEdit, onPick, onHover, onMenu, onMarquee, onMove, onResize, onDrop }: EditorOverlayProps) => {
    const pointedAt = useStore(hovered);
    const root = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag | null>(null);
    const [ live, setLive ] = useState<{ dx: number; dy: number; guides: { x?: number; y?: number } } | null>(null);
    const [ resizing, setResizing ] = useState<{ kind: DragKind; dx: number; dy: number } | null>(null);
    const [ marquee, setMarquee ] = useState<DesignBox | null>(null);
    // The last point clicked to pick: which copy of a template drawn many times (a grid's items) holds the pick.
    const [ clicked, setClicked ] = useState<{ x: number; y: number } | null>(null);
    const picked = elements.filter(element => selected.some(each => samePick(each, element)));
    const others = elements.filter(element => !selected.some(each => samePick(each, element)) && (element.key !== ''));
    const group = unionOf(picked.flatMap(element => element.rects));
    // Pointed at and not picked, and nothing being dragged: outlined and named.
    const pointed = !live && !marquee && !resizing && pointedAt ? elements.find(element => samePick(element, pointedAt) && !selected.some(each => samePick(each, element))) : undefined;
    // One screen pixel, in the overlay's pixels.
    const px = 1 / scale;

    /** A pointer's place in the overlay's pixels, whatever the preview's zoom. */
    const pointOf = (clientX: number, clientY: number) => {
        const frame = root.current!.getBoundingClientRect();

        return { x: (clientX - frame.left) * px, y: (clientY - frame.top) * px };
    };

    const inGroup = (x: number, y: number) => picked.some(element => element.rects.some(box => holds(box, x, y)));

    const snapped = (dx: number, dy: number, from: DesignBox) => {
        const moving = { ...from, x: from.x + dx, y: from.y + dy };
        const boxes = snapToOthers ? others.flatMap(element => element.rects) : [];
        const sx = snapAxis(moving, boxes, 'x', SNAP_PX * px);
        const sy = snapAxis(moving, boxes, 'y', SNAP_PX * px);

        return { dx: dx + (sx?.shift ?? 0), dy: dy + (sy?.shift ?? 0), snappedX: !!sx, snappedY: !!sy, guides: { ...(sx ? { x: sx.at } : {}), ...(sy ? { y: sy.at } : {}) } };
    };

    const hover = (x: number, y: number) => {
        const under = elementAt(elements, x, y);
        const next = under ? { template: under.template, key: under.key } : null;

        if (!samePick(next, pointedAt) && (next || pointedAt)) onHover(next);
    };

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        const { x, y } = pointOf(event.clientX, event.clientY);
        const handle = (event.target as HTMLElement).dataset.handle as DragKind | undefined;
        const additive = event.shiftKey || event.ctrlKey || event.metaKey;

        if (handle && group && canEdit) drag.current = { mode: 'resize', kind: handle, x, y, from: group };
        else if (group && !additive && inGroup(x, y) && canEdit) drag.current = { mode: 'move', x, y, moved: false, additive, from: group };
        else drag.current = { mode: 'marquee', x, y, moved: false, additive };
    };

    const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const at = drag.current;
        const { x, y } = pointOf(event.clientX, event.clientY);

        if (!at) {
            hover(x, y);

            return;
        }

        const dx = x - at.x;
        const dy = y - at.y;

        if (at.mode === 'resize') {
            setResizing({ kind: at.kind, dx, dy });
            onResize(at.kind, dx, dy, false);

            return;
        }

        if (!at.moved && (Math.abs(dx) < CLICK_SLOP_PX * px) && (Math.abs(dy) < CLICK_SLOP_PX * px)) return;

        at.moved = true;

        if (at.mode === 'marquee') {
            setMarquee({ x: Math.min(at.x, x), y: Math.min(at.y, y), width: Math.abs(dx), height: Math.abs(dy) });

            return;
        }

        const snap = snapped(dx, dy, at.from);

        setLive({ dx: snap.dx, dy: snap.dy, guides: snap.guides });
        onMove({ dx: snap.dx, dy: snap.dy, snapped: { x: snap.snappedX, y: snap.snappedY }, done: false });
    };

    const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        const at = drag.current;

        drag.current = null;

        if (!at) return;

        const { x, y } = pointOf(event.clientX, event.clientY);

        if (at.mode === 'resize') {
            onResize(at.kind, x - at.x, y - at.y, true);
            window.setTimeout(() => setResizing(null), DROP_SETTLE_MS);

            return;
        }

        if (!at.moved) {
            setClicked({ x, y });
            onPick(x, y, at.additive);

            return;
        }

        if (at.mode === 'marquee') {
            const box = { x: Math.min(at.x, x), y: Math.min(at.y, y), width: Math.abs(x - at.x), height: Math.abs(y - at.y) };
            const inside = (rect: DesignBox) => (rect.width > 0) && (rect.x >= box.x) && (rect.y >= box.y) && (rect.x + rect.width <= box.x + box.width) && (rect.y + rect.height <= box.y + box.height);

            setMarquee(null);
            onMarquee(others.concat(at.additive ? picked : []).filter(element => element.rects.length && element.rects.every(inside)).map(({ template, key }) => ({ template, key })), at.additive);

            return;
        }

        const snap = snapped(x - at.x, y - at.y, at.from);

        onMove({ dx: snap.dx, dy: snap.dy, snapped: { x: snap.snappedX, y: snap.snappedY }, done: true });
        window.setTimeout(() => setLive(null), DROP_SETTLE_MS);
    };

    const onContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
        event.preventDefault();

        const { x, y } = pointOf(event.clientX, event.clientY);

        // A right-click on what is picked keeps the pick (several of them, to act on together); anywhere else picks what is there.
        if (!inGroup(x, y)) {
            setClicked({ x, y });
            onPick(x, y, false);
        }

        onMenu(event.clientX, event.clientY);
    };

    const onDragOver = (event: DragEvent<HTMLDivElement>) => {
        if (event.dataTransfer.types.includes(PALETTE_MIME)) event.preventDefault();
    };

    const onDropped = (event: DragEvent<HTMLDivElement>) => {
        const kind = event.dataTransfer.getData(PALETTE_MIME);

        if (!kind) return;

        event.preventDefault();

        const { x, y } = pointOf(event.clientX, event.clientY);

        onDrop(kind, Math.round(x), Math.round(y));
    };

    const shifted = (box: DesignBox) => (live ? { ...box, x: box.x + live.dx, y: box.y + live.dy } : box);
    let handlesBox = (picked.length === 1) ? group : undefined;

    if (handlesBox && resizing) {
        const change = dragged(resizing.kind, handlesBox, resizing.dx, resizing.dy);

        handlesBox = { x: change.x ?? handlesBox.x, y: change.y ?? handlesBox.y, width: change.width ?? handlesBox.width, height: change.height ?? handlesBox.height };
    } else if (handlesBox) handlesBox = shifted(handlesBox);

    const apartBox = apart ? copyHolding(elements, apart.template, [ ...(clicked ? [ clicked ] : []), ...picked.filter(element => element.template === apart.template).flatMap(element => element.rects.slice(0, 1).map(centreOf)) ]) : undefined;
    // Its name under it, or inside its foot where the area shown ends below it (the room screen's toolbar, a window's foot).
    const apartLabelBelow = !!apartBox && (apartBox.y + apartBox.height + (LABEL_PX * px) <= area.y + area.height);
    // A chip over a box: inside its top where there is no room for it above, in the area shown.
    const chipInside = (box: DesignBox) => box.y - (LABEL_PX * px) < area.y;

    return (
        <div
            ref={root}
            data-window-editor
            className="pointer-events-auto absolute inset-0 select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={() => pointedAt && !drag.current && onHover(null)}
            onContextMenu={onContextMenu}
            onDragOver={onDragOver}
            onDrop={onDropped}
        >
            {apart && apartBox && (
                <div className="pointer-events-none absolute overflow-hidden" style={{ left: area.x, top: area.y, width: area.width, height: area.height }}>
                    <div
                        data-apart={apart.template}
                        className="absolute"
                        style={{ left: apartBox.x - area.x, top: apartBox.y - area.y, width: apartBox.width, height: apartBox.height, boxShadow: `0 0 0 ${SHADE_SPREAD}px rgb(0 0 0 / 0.55)`, outline: `${px}px solid rgb(255 255 255 / 0.75)` }}
                    >
                        <span className={cx('absolute left-0 h-[18px] max-w-60 truncate bg-black/80 px-1.5 py-px text-[10px] leading-4 font-semibold whitespace-nowrap text-white', apartLabelBelow ? 'top-full origin-top-left rounded-b-[4px]' : 'bottom-0 origin-bottom-left rounded-t-[4px]')} style={{ transform: `scale(${px})` }}>
                            {apart.name}
                        </span>
                    </div>
                </div>
            )}
            {(show.rects || show.names || show.tags) && elements.map(element => element.rects.slice(0, 1).map(box => (
                <div key={`${element.template}|${element.key}`} data-debug-rect={element.key} className="absolute" style={{ left: box.x, top: box.y, width: box.width, height: box.height, ...(show.rects ? { outline: `${px}px solid rgb(217 70 239 / 0.7)` } : {}) }}>
                    {(show.names || show.tags) && (
                        <span className="absolute top-0 left-0 max-w-full origin-top-left truncate bg-black/70 px-0.5 font-mono text-[9px] leading-tight text-white" style={{ transform: `scale(${px})`, maxWidth: box.width * scale }}>
                            {[ show.names ? (element.name ?? (element.key || 'window')) : null, show.tags ? [ element.tag, ...element.tags ].join(' ') : null ].filter(Boolean).join(' · ')}
                        </span>
                    )}
                </div>
            )))}
            {pointed?.rects.map((box, at) => (
                <div key={`hover|${at}`} data-hovered={pointed.key} className="absolute" style={{ left: box.x, top: box.y, width: box.width, height: box.height, outline: `${px}px dashed var(--color-accent)`, outlineOffset: 0 }}>
                    {at === 0 && <ElementChip element={pointed} scale={scale} picked={false} inside={chipInside(box)} />}
                </div>
            ))}
            {picked.flatMap(element => element.rects.map((box, at) => {
                const shown = shifted(box);

                return (
                    <div key={`${element.template}|${element.key}|${at}`} data-picked={element.key} className="absolute" style={{ left: shown.x, top: shown.y, width: shown.width, height: shown.height, outline: `${1.5 * px}px solid var(--color-accent)` }}>
                        {at === 0 && picked.length === 1 && !live && !resizing && <ElementChip element={element} scale={scale} picked inside={chipInside(shown)} />}
                    </div>
                );
            }))}
            {handlesBox && canEdit && (
                <div aria-label="The picked element" className="absolute" style={{ left: handlesBox.x, top: handlesBox.y, width: handlesBox.width, height: handlesBox.height }}>
                    {HANDLES.map(handle => (
                        <span
                            key={handle.kind}
                            aria-label={`Resize ${handle.kind}`}
                            data-handle={handle.kind}
                            className="absolute bg-white shadow-sm"
                            style={{ left: handle.left, top: handle.top, width: HANDLE_PX * px, height: HANDLE_PX * px, marginLeft: -HANDLE_PX * px / 2, marginTop: -HANDLE_PX * px / 2, border: `${1.5 * px}px solid var(--color-accent)`, borderRadius: 2 * px, cursor: handle.cursor }}
                        />
                    ))}
                </div>
            )}
            {live?.guides.x !== undefined && <div data-guide="x" className="absolute top-0 bottom-0 bg-rose-500" style={{ left: live.guides.x, width: px }} />}
            {live?.guides.y !== undefined && <div data-guide="y" className="absolute right-0 left-0 bg-rose-500" style={{ top: live.guides.y, height: px }} />}
            {marquee && <div data-marquee className="absolute bg-accent/10" style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height, border: `${px}px solid var(--color-accent)` }} />}
        </div>
    );
};
