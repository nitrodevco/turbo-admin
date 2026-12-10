import { Crosshair } from 'lucide-react';
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { useClientAssets } from '#/api/assets';
import { useCatalogTree } from '#/api/catalog';
import { Segmented } from '#/components/ui';
import { cx } from '#/lib/cx';

import { DESIGN_DESKTOP } from './designDesktop';
import { designFrameId, designSamples } from './designSamples';

/** The `type` every message to and from the client's preview host carries. */
const MESSAGE_TYPE = 'nitro-preview';

/**
 * How often a changing draft is sent at most (the latest of it, and the last one always): the client
 * patches the window again for each, so a drag or typing is drawn as it goes, not once it stops.
 */
const SEND_EVERY_MS = 100;

/** The most a board's desktop grows to, either way. */
const MOST_DESKTOP_PX = 4096;

/** How far past a board's window what an editor draws over it still shows (screen pixels): the handles and outlines on its edges. */
const OVERLAY_ROOM_PX = 8;

/** How long a window's box stays the same before the board shows it: the client's first boxes can be passing ones (a frame before its content is laid out). */
const SETTLE_MS = 200;

/** The longest a board stays hidden after the window changes: then it shows what is drawn, settled or not (a window that keeps moving, a client that says no box). */
const REVEAL_AT_MOST_MS = 2000;

/** The least room a board's name and size get over a small window drawn small. */
const BOARD_LABEL_MIN_PX = 160;

/** A patch file as the client reads it: what an editor's draft stands in for, per owner. */
export interface DesignPatchFile {
    patches: { template: string; ops: unknown; order?: number | null }[];
    /** Where the owner's files are, for a relative picture its ops bind (a theme no player is given yet has no entry in the hotel's list). */
    base?: string;
}

/** An appearance editor's unsaved changes, as the client draws them. */
export interface DesignDraft {
    /** Per owner (a plugin's key, the hotel's own `hotel`), the patch file in place of its saved one. */
    patches?: Record<string, DesignPatchFile>;
    /** Theme style values over the hotel's, by `<plugin key>:<name>`, as the client reads them (a colour a number). */
    styles?: Record<string, unknown>;
    /** Variables' entries over the hotel's: each a path into one (`[ 'frame.overrides', 'catalog', 'color' ]`) and its value. */
    variables?: { path: string[]; value: unknown }[];
    /** Texts over the hotel's, by key. */
    texts?: Record<string, string>;
    /** Windows defined as data over the saved ones, by `<plugin key>/<name>`: a window drawn as `<plugin key>/windows/<name>`. */
    windows?: Record<string, unknown>;
}

/** The element a press in the preview picked: its key, as a patch's `element` names it. */
export interface DesignSelection {
    template: string;
    /** The part template the element belongs to (a grid item, a page layout drawn inside the window); none for the window's own. */
    part?: string;
    /** Null for an element no key reaches (one the window's code made). */
    key: string | null;
    tag: string;
    name: string | null;
    /** What it is drawn with, its patches applied (the client's own element). */
    element?: DesignElementValues;
    /** From the window's root down to it, each step's template and key. */
    path?: DesignPathStep[];
    /** Its style and caption as the client draws it. */
    style?: string | null;
    caption?: string | null;
    /** The text the client shows for each `${key}` of its caption. */
    texts?: Record<string, string>;
}

/** One step of the way from the window down to a picked element. */
export interface DesignPathStep {
    template: string;
    key: string | null;
    tag: string;
    name: string | null;
}

/** A picked element's own values as the client draws it, as a patch's `set` names them. */
export interface DesignElementValues {
    x: number;
    y: number;
    width: number;
    height: number;
    color: number | string | null;
    hidden: boolean;
    vars: Record<string, unknown>;
    params: Record<string, unknown>;
}

/** A named state a window is drawn in (a catalogue page per layout), as the preview host says them. */
export interface DesignState {
    id: string;
    name: string;
}

/** A box in the preview's own pixels (the frame's CSS pixels, from its top left). */
export interface DesignBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Where the outlined element is drawn: `scale` is a patch's pixels per preview pixel. */
export interface DesignRects {
    key: string;
    rects: DesignBox[];
    scale: number;
}

/** Every element a key reaches drawn in the window, as the client says them while an editor asks (`boxes`). */
export interface DesignBoxes {
    template: string;
    elements: { template: string; key: string; tag: string; name: string | null; tags: string[]; rects: DesignBox[] }[];
    scale: number;
}

/** What a board shows of the desktop: the window, cut out of the desktop it is drawn on. */
export interface DesignArea {
    /** The template drawn. */
    template: string;
    /** The part of the desktop shown, in its pixels. */
    box: DesignBox;
    /** Whether `box` is the window's own; else it is the whole desktop (nothing of the window drawn yet, or no box of its own: the room screen, a frame Nitro draws). */
    window: boolean;
}

type GrownDesktop = { template: string; width: number; height: number };

/** Where the template's window is drawn (the boxes of its root, which a grid of copies has several of), or null when nothing of it is drawn there. */
const windowBoxOf = (elements: DesignBoxes['elements'], template: string): DesignBox | null => {
    const boxes = elements.filter(element => (element.template === template) && (element.key === '')).flatMap(element => element.rects);

    if (!boxes.length) return null;

    const left = Math.min(...boxes.map(box => box.x));
    const top = Math.min(...boxes.map(box => box.y));

    return { x: left, y: top, width: Math.max(...boxes.map(box => box.x + box.width)) - left, height: Math.max(...boxes.map(box => box.y + box.height)) - top };
};

/** The desktop grown to hold `box` where the client drew it (never shrunk while the template is drawn), or `was` when it holds it already. */
const grownFor = (was: GrownDesktop | null, template: string, box: DesignBox): GrownDesktop | null => {
    const from = (was?.template === template) ? was : { template, ...DESIGN_DESKTOP };
    const width = Math.min(MOST_DESKTOP_PX, Math.max(from.width, Math.ceil(box.x + box.width)));
    const height = Math.min(MOST_DESKTOP_PX, Math.max(from.height, Math.ceil(box.y + box.height)));

    return ((width === from.width) && (height === from.height)) ? was : { template, width, height };
};

/** The window's box cut out of the desktop, in whole pixels and as far as the desktop reaches; null when none of it is on the desktop. */
const cutOf = (box: DesignBox | null | undefined, desktop: { width: number; height: number }): DesignBox | null => {
    if (!box) return null;

    const left = Math.max(0, Math.floor(box.x));
    const top = Math.max(0, Math.floor(box.y));
    const right = Math.min(desktop.width, Math.ceil(box.x + box.width));
    const bottom = Math.min(desktop.height, Math.ceil(box.y + box.height));

    return ((right > left) && (bottom > top)) ? { x: left, y: top, width: right - left, height: bottom - top } : null;
};

/** What an editor drawing over the preview can ask of it. */
export interface DesignPreviewControls {
    /** Picks the element at a point of the preview (its own pixels), as a press there would. */
    pick: (x: number, y: number) => void;
    /** A window's template as the client draws it with the draft's patches (null: none, or no client): what a copy of it starts as. */
    source: (template: string) => Promise<unknown>;
}

interface DesignReport {
    owners: { owner: string; count: number; applied: number }[];
    unmatched: { owner: string; element: string }[];
    ineffective: { owner: string; element: string; property: string }[];
    conflicts: { element: string; property: string; owners: string[] }[];
    errors: { owner: string; message: string }[];
    missingStyles: string[];
}

type HostMessage = {
    type: typeof MESSAGE_TYPE;
    event: 'ready' | 'shown' | 'error' | 'report' | 'select' | 'rect' | 'boxes' | 'source';
    /** On `source`: the template asked for. */
    source?: unknown;
    message?: string;
    template?: string;
    part?: string;
    base?: boolean;
    key?: string | null;
    tag?: string;
    name?: string | null;
    element?: DesignElementValues;
    path?: DesignPathStep[];
    style?: string | null;
    caption?: string | null;
    texts?: Record<string, string>;
    rects?: DesignBox[];
    scale?: number;
    /** On `boxes`: every element drawn. */
    elements?: DesignBoxes['elements'];
    /** On `ready`: the named states of the windows the host draws with sample content, by window. */
    states?: Record<string, DesignState[]>;
} & Partial<DesignReport>;

const isHostMessage = (data: unknown): data is HostMessage => (typeof data === 'object') && (data !== null) && ((data as HostMessage).type === MESSAGE_TYPE);

/** What the client said of the draft's patches, in words, for the editor's owner (every owner without one). */
const feedbackLines = (report: DesignReport, owner: string | undefined) => {
    const mine = <T extends { owner: string }>(list: T[]) => (owner ? list.filter(entry => entry.owner === owner) : list);
    const counts = mine(report.owners);
    const ops = counts.reduce((sum, entry) => sum + entry.count, 0);
    const applied = counts.reduce((sum, entry) => sum + entry.applied, 0);
    const lines: { tone: 'good' | 'warn' | 'bad'; text: string }[] = [];

    if (ops > 0) lines.push({ tone: applied === ops ? 'good' : 'warn', text: `${applied} of ${ops} op(s) change the window.` });

    for (const miss of mine(report.unmatched)) lines.push({ tone: 'bad', text: `Matches nothing: '${miss.element}' is no element of this window.` });
    for (const dead of mine(report.ineffective)) lines.push({ tone: 'warn', text: `Changes nothing: the window's own code sets ${dead.property} of '${dead.element}', and what it sets is drawn.` });
    for (const clash of report.conflicts.filter(entry => !owner || entry.owners.includes(owner))) lines.push({ tone: 'warn', text: `${clash.owners.join(' and ')} both set ${clash.property} of '${clash.element}': the last one wins.` });
    for (const error of mine(report.errors)) lines.push({ tone: 'bad', text: `${error.owner}: ${error.message}` });
    for (const style of report.missingStyles) lines.push({ tone: 'warn', text: `\${style:${style}} has no value: the op keeps the placeholder.` });

    return lines;
};

const TONE_CLASS = { good: 'text-good', warn: 'text-warn', bad: 'text-bad' } as const;

interface DesignPreviewProps {
    /** The window: a template's id (`<library>/<asset>`), or a frame Nitro draws itself by its frame id. */
    template: string;
    part?: string;
    /** The window's state to draw (a tab, a page, empty or loading), as the client's window map names it. */
    state?: string;
    /** The preview's size against the game's desktop (1 = the size the game is played at). */
    zoom?: number;
    draft?: DesignDraft;
    /** Whose ops the lines under the preview are about: the editor's owner. */
    owner?: string;
    /** The element outlined in the preview (a row hovered in a tree). */
    highlight?: string | null;
    /** An editor's own pick, outlined in place of the last press's (null: none). */
    selected?: string | null;
    /** The template `selected` is a key of, when it is not the window's own: a part drawn inside it, a window of the room screen. */
    selectedIn?: string;
    /** A press in the preview: the element it picked. */
    onSelect?: (selection: DesignSelection) => void;
    /** Where the outlined element is drawn, each time it moves. */
    onRects?: (rects: DesignRects) => void;
    /** The states the client draws windows in, by window, once it is ready. */
    onStates?: (states: Record<string, DesignState[]>) => void;
    /** Every element's boxes, said each time one moves (a window editor's outlines, marquee and guides). */
    onBoxes?: (boxes: DesignBoxes) => void;
    /** Drawn over the window, in its pixels: a visual editor's handles. */
    overlay?: ReactNode;
    controls?: Ref<DesignPreviewControls | null>;
    /** Habbo's own drawn (no patch, no frame override), as an editor's own switch says: given, the preview draws no switch of its own. */
    base?: boolean;
    /**
     * Drawn as a board on an editor's canvas: the window alone, cut out of the desktop it is drawn
     * on (which grows to hold it), with this name over it, its size and the client's state, on a
     * shadow; no switch, and no line of what a press picked.
     */
    board?: ReactNode;
    /** On a board: what of the desktop it shows, each time that changes, once the client has drawn the window. */
    onArea?: (area: DesignArea) => void;
}

/**
 * The window as the game draws it, with the draft applied before it is saved: the client's own
 * preview host in a frame, sent the draft on every change. "Habbo's own" shows it with no patch and
 * no frame override. A press on the window picks the element under it (its key, for the editor); the
 * lines under it say what the draft's ops did there - those that match nothing or change nothing -
 * as the client itself worked it out. The client listens only to the origins its
 * `preview.allowed_origins` names: until the hotel names the panel's there, it stays on its loading screen.
 */
export const DesignPreview = ({ template, part, state, zoom = 1, draft, owner, highlight, selected, selectedIn, onSelect, onRects, onStates, onBoxes, overlay, controls, base: told, board, onArea }: DesignPreviewProps) => {
    const assets = useClientAssets();
    const url = assets?.preview || null;
    const frame = useRef<HTMLIFrameElement>(null);
    const [ ready, setReady ] = useState(false);
    const [ error, setError ] = useState<string | null>(null);
    const [ chosen, setBase ] = useState(false);
    const base = told ?? chosen;
    const [ report, setReport ] = useState<DesignReport | null>(null);
    const [ picked, setPicked ] = useState<DesignSelection | null>(null);
    const select = useRef(onSelect);
    const rects = useRef(onRects);
    const states = useRef(onStates);
    const boxes = useRef(onBoxes);
    const area = useRef(onArea);
    const onBoard = board !== undefined;
    // A board cuts the window out of the desktop: where it is drawn comes with every element's boxes.
    const wantsBoxes = !!onBoxes || onBoard;
    // Where the client last drew a template's window (null: no box of its own), and the desktop grown to hold it.
    const [ measured, setMeasured ] = useState<{ template: string; box: DesignBox | null } | null>(null);
    const [ grown, setGrown ] = useState<GrownDesktop | null>(null);
    const desktop = (onBoard && (grown?.template === template)) ? grown : DESIGN_DESKTOP;
    // Unknown until the client has drawn this template: the whole desktop is shown until then, and for what has no box of its own.
    const windowBox = (measured?.template === template) ? measured.box : undefined;
    const cut = cutOf(windowBox, desktop);
    const shown = cut ?? { x: 0, y: 0, width: desktop.width, height: desktop.height };
    // The template whose window the board shows: hidden from when the window changes until the client has drawn it and its box
    // has settled, so neither what was drawn before nor the passing boxes of a window being laid out show; then it fades in,
    // its area said (and fitted). The room screen and Nitro's own frames (no library in their id) have no box to wait for.
    const [ revealed, setRevealed ] = useState<string | null>(null);
    const shownNow = !onBoard || (revealed === template);
    const boxless = !template.includes('/');
    const boxKey = (windowBox === undefined) ? undefined : JSON.stringify(windowBox);
    // When the window and its draft were last sent to the client.
    const sentAt = useRef(0);
    // The `source` asks waiting for the host's answer, by template.
    const sources = useRef(new Map<string, ((source: unknown) => void)[]>());
    const origin = url ? new URL(url).origin : null;
    const catalog = useCatalogTree().data;
    const items = useMemo(() => designSamples(template, { catalog, catalogIcon: assets?.catalogIcon ?? '' }), [ template, catalog, assets?.catalogIcon ]);
    // The draft by value: an editor builds a new object each render, which is not a new draft.
    const draftKey = JSON.stringify(draft ?? {});

    useEffect(() => {
        select.current = onSelect;
        rects.current = onRects;
        states.current = onStates;
        boxes.current = onBoxes;
        area.current = onArea;
    }, [ onSelect, onRects, onStates, onBoxes, onArea ]);

    useImperativeHandle(controls, () => ({
        pick: (x: number, y: number) => {
            if (origin) frame.current?.contentWindow?.postMessage({ type: MESSAGE_TYPE, window: 'design', pick: { x, y } }, origin);
        },
        source: (template: string) => new Promise<unknown>((resolve) => {
            const target = frame.current?.contentWindow;

            if (!origin || !target) return resolve(null);

            sources.current.set(template, [ ...(sources.current.get(template) ?? []), resolve ]);
            target.postMessage({ type: MESSAGE_TYPE, window: 'design', source: template }, origin);
        }),
    }), [ origin ]);

    useEffect(() => {
        if (!origin) return;

        const onMessage = (event: MessageEvent<unknown>) => {
            if ((event.origin !== origin) || (event.source !== frame.current?.contentWindow) || !isHostMessage(event.data)) return;

            const data = event.data;

            if (data.event === 'ready') {
                setReady(true);
                states.current?.(data.states ?? {});
            } else if (data.event === 'error') setError(data.message ?? 'error');
            else if (data.event === 'shown') setError(null);
            else if (data.event === 'source') {
                const waiting = sources.current.get(data.template ?? '') ?? [];

                sources.current.delete(data.template ?? '');
                waiting.forEach(resolve => resolve(data.source ?? null));
            } else if (data.event === 'report') setReport({ owners: data.owners ?? [], unmatched: data.unmatched ?? [], ineffective: data.ineffective ?? [], conflicts: data.conflicts ?? [], errors: data.errors ?? [], missingStyles: data.missingStyles ?? [] });
            else if (data.event === 'boxes') {
                const drawn = data.template ?? '';
                // A container that draws nothing (the window's empty wrapper, at the desktop's corner) is not where its element is.
                const elements = (data.elements ?? []).map(element => ({ ...element, rects: element.rects.filter(rect => (rect.width > 0) || (rect.height > 0)) }));
                const box = windowBoxOf(elements, drawn);

                boxes.current?.({ template: drawn, elements, scale: data.scale ?? 1 });
                setMeasured(was => (((was?.template === drawn) && (JSON.stringify(was.box) === JSON.stringify(box))) ? was : { template: drawn, box }));

                if (box) setGrown(was => grownFor(was, drawn, box));
            } else if (data.event === 'rect') {
                if (typeof data.key === 'string') rects.current?.({ key: data.key, rects: data.rects ?? [], scale: data.scale ?? 1 });
            } else if (data.event === 'select') {
                const selection = { template: data.template ?? '', ...(data.part ? { part: data.part } : {}), key: data.key ?? null, tag: data.tag ?? '', name: data.name ?? null, ...(data.element ? { element: data.element } : {}), ...(data.path ? { path: data.path } : {}), style: data.style ?? null, caption: data.caption ?? null, ...(data.texts ? { texts: data.texts } : {}) };

                setPicked(selection);
                select.current?.(selection);
            }
        };

        window.addEventListener('message', onMessage);

        return () => window.removeEventListener('message', onMessage);
    }, [ origin ]);

    // A change waits out the rest of SEND_EVERY_MS since the last one sent (none after a pause), and the latest is sent then.
    useEffect(() => {
        if (!ready || !origin || !template) return;

        const timer = window.setTimeout(() => {
            sentAt.current = performance.now();
            frame.current?.contentWindow?.postMessage({
                type: MESSAGE_TYPE,
                window: 'design',
                template,
                part,
                state,
                frame: designFrameId(template),
                base,
                draft: JSON.parse(draftKey) as DesignDraft,
                items,
            }, origin);
        }, Math.max(0, sentAt.current + SEND_EVERY_MS - performance.now()));

        return () => window.clearTimeout(timer);
    }, [ ready, origin, template, part, state, base, draftKey, items ]);

    // An outline changes nothing else: sent at once, without the draft.
    useEffect(() => {
        if (!ready || !origin) return;

        // A pick names its own template: the client outlines the key there (a part, a window of the room screen).
        const of = (typeof highlight === 'string') ? undefined : (selected !== undefined) ? selectedIn : (picked?.part ?? undefined);

        frame.current?.contentWindow?.postMessage({ type: MESSAGE_TYPE, window: 'design', highlight: highlight ?? ((selected !== undefined) ? selected : picked?.key) ?? null, ...(of ? { in: of } : {}) }, origin);
    }, [ ready, origin, highlight, selected, selectedIn, picked ]);

    // Every element's boxes, only while an editor asks: measuring them costs the client a walk of the window.
    useEffect(() => {
        if (!ready || !origin) return;

        frame.current?.contentWindow?.postMessage({ type: MESSAGE_TYPE, window: 'design', boxes: wantsBoxes }, origin);
    }, [ ready, origin, wantsBoxes ]);

    // Shown once the window's box (or the absence of one, for what has none) has stayed the same SETTLE_MS.
    useEffect(() => {
        if (shownNow || (boxKey === undefined) || ((boxKey === 'null') && !boxless)) return;

        const timer = window.setTimeout(() => setRevealed(template), SETTLE_MS);

        return () => window.clearTimeout(timer);
    }, [ shownNow, boxKey, boxless, template ]);

    // At most REVEAL_AT_MOST_MS after the window changes, whatever the client said.
    useEffect(() => {
        if (shownNow) return;

        const timer = window.setTimeout(() => setRevealed(template), REVEAL_AT_MOST_MS);

        return () => window.clearTimeout(timer);
    }, [ shownNow, template ]);

    // What the board shows, said once it is shown and each time it changes.
    const areaKey = (onBoard && shownNow) ? JSON.stringify({ template, box: shown, window: !!cut } satisfies DesignArea) : null;

    useEffect(() => {
        if (areaKey) area.current?.(JSON.parse(areaKey) as DesignArea);
    }, [ areaKey ]);

    // Wrapped at a readable width: on the studio's canvas a line of its own length ran out under the panes beside it.
    if (!url) return <p className="max-w-sm text-xs text-balance text-muted">No preview: the server knows no client to draw it with (Turbo:Admin:ClientPreviewUrl, else Turbo:Admin:ClientConfigUrl).</p>;

    const lines = (report && !base) ? feedbackLines(report, owner) : [];
    const scaled = zoom === 1 ? undefined : `scale(${zoom})`;
    const iframe = <iframe ref={frame} src={url} title="The window in the game" style={{ width: desktop.width, height: desktop.height }} className="block border-0" />;
    const feedback = lines.length > 0 && (
        <ul className="flex flex-col gap-0.5" style={onBoard ? { maxWidth: shown.width * zoom } : undefined}>
            {lines.map(line => <li key={line.text} className={`${onBoard ? 'text-[11px]' : 'text-xs'} ${TONE_CLASS[line.tone]}`}>{line.text}</li>)}
        </ul>
    );

    if (onBoard) {
        // The whole desktop, moved so the part shown is at the board's top left: the frame, and the editor's layer over it in the same pixels.
        const desktopLayer = (children: ReactNode) => (
            <div className="absolute origin-top-left" style={{ left: -shown.x * zoom, top: -shown.y * zoom, width: desktop.width, height: desktop.height, transform: scaled }}>{children}</div>
        );

        return (
            <div className="flex w-max flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[11px] whitespace-nowrap text-muted" style={{ maxWidth: Math.max(shown.width * zoom, BOARD_LABEL_MIN_PX) }}>
                    <span className="truncate font-medium text-ink/80">{board}</span>
                    {shownNow && <span className="tabular-nums opacity-80">{`${shown.width} × ${shown.height}`}</span>}
                    {(!ready || error) && <span className={error ? 'truncate text-bad' : 'truncate'}>{!ready ? 'Waiting for the client' : `The client could not draw it: ${error}`}</span>}
                    {ready && !error && !shownNow && <span className="truncate">Drawing the window</span>}
                    {base && ready && !error && <span className="rounded-full bg-subtle px-1.5 py-px text-[10px] font-semibold">Habbo&apos;s own</span>}
                </div>
                {/* The canvas zooms about this corner: the part shown's, not the desktop's. */}
                {/*
                  * Hidden at once when the window changes, faded in once it is drawn (a moment late: a box that passed for longer than
                  * SETTLE_MS is fitted again by then); hidden by its opacity alone, and not pressed meanwhile: a frame the browser sees
                  * as hidden (visibility, display) stops drawing, and the client says no boxes.
                  */}
                <div data-canvas-origin className={cx('relative', shownNow ? 'opacity-100 transition-opacity delay-75 duration-150' : 'pointer-events-none opacity-0')} style={{ width: shown.width * zoom, height: shown.height * zoom }}>
                    <div className="absolute inset-0 overflow-hidden rounded-[3px] bg-black shadow-[0_1px_3px_rgba(0,0,0,0.18),0_12px_40px_-12px_rgba(0,0,0,0.35)]">{desktopLayer(iframe)}</div>
                    {/* Past the window's edge only as far as its handles reach: the rest of the desktop is not there to press. */}
                    {overlay && !base && shownNow && <div className="pointer-events-none absolute inset-0" style={{ clipPath: `inset(-${OVERLAY_ROOM_PX}px)` }}>{desktopLayer(overlay)}</div>}
                    {/* Habbo's own on an editor's canvas: nothing to pick, and the wheel and a pinch stay the canvas's, not the frame's. */}
                    {overlay && base && <div className="absolute inset-0" />}
                </div>
                {feedback}
            </div>
        );
    }

    const stage = (
        <div style={{ width: desktop.width * zoom, height: desktop.height * zoom }}>
            <div className="relative origin-top-left" style={{ width: desktop.width, height: desktop.height, transform: scaled }}>
                {iframe}
                {overlay && !base && <div className="pointer-events-none absolute inset-0">{overlay}</div>}
                {overlay && base && <div className="absolute inset-0" />}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
                {told === undefined && <Segmented label="Show" value={base ? 'base' : 'draft'} onChange={value => setBase(value === 'base')} options={[ { value: 'draft', label: 'With the changes' }, { value: 'base', label: 'Habbo\'s own' } ]} />}
                <span className="text-xs text-muted">
                    {!ready ? 'Waiting for the client' : error ? `The client could not draw it: ${error}` : base ? 'As Habbo draws it: no patch, no frame override.' : 'The game\'s own window, unsaved changes included. Click an element to pick it.'}
                </span>
            </div>
            <div className="overflow-auto rounded-xl border border-line bg-black">{stage}</div>
            {picked && (selected === undefined) && (
                <p className="flex items-center gap-1.5 text-xs">
                    <Crosshair className="size-3.5 text-accent" />
                    {picked.key === null
                        ? <span className="text-muted">{`A ${picked.tag} the window's code made: no key reaches it.`}</span>
                        : <span>{'Picked '}<code className="font-mono">{picked.key === '' ? '\'\' (the window)' : picked.key}</code>{` - ${picked.tag}${picked.name && picked.name !== picked.key ? ` ${picked.name}` : ''}`}</span>}
                </p>
            )}
            {feedback}
        </div>
    );
};
