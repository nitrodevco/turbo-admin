import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
import { memo, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { useTextSearch } from '#/api/gamedata';
import type { TemplateIndex, WindowElement, WindowTemplate } from '#/api/windows';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';

import { AreaBadge } from './AreaBadge';
import { OWN_WINDOWS_AREA } from './dataWindows';
import { AREAS, HUD_WINDOW, type StudioWindow, templateName, windowMatch } from './windows';

const THUMB_WIDTH = 22;
const THUMB_HEIGHT = 16;

/** How deep the outline draws a window's elements: its frame, its panes and their contents. */
const THUMB_DEPTH = 3;

/** A window's outline, drawn from its layout: its frame and the boxes inside it, scaled down. */
const Thumbnail = ({ template }: { template: WindowTemplate | undefined }) => {
    if (!template || !template.width || !template.height) return <span className="inline-block shrink-0 rounded-[3px] border border-dashed border-line" style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT }} />;

    const scale = Math.min(THUMB_WIDTH / template.width, THUMB_HEIGHT / template.height);
    const boxes: { rect: WindowElement['rect']; depth: number }[] = [];
    const visit = (elements: readonly WindowElement[], depth: number, x: number, y: number) => {
        for (const element of elements) {
            if (element.hidden || depth > THUMB_DEPTH) continue;

            const rect: WindowElement['rect'] = [ x + element.rect[0], y + element.rect[1], element.rect[2], element.rect[3] ];

            boxes.push({ rect, depth });
            visit(element.children ?? [], depth + 1, rect[0], rect[1]);
        }
    };

    visit(template.elements, 0, 0, 0);

    return (
        <svg width={THUMB_WIDTH} height={THUMB_HEIGHT} className="shrink-0" aria-hidden>
            <g transform={`translate(${(THUMB_WIDTH - (template.width * scale)) / 2} ${(THUMB_HEIGHT - (template.height * scale)) / 2}) scale(${scale})`}>
                {boxes.map(({ rect, depth }, at) => (
                    <rect key={at} x={rect[0]} y={rect[1]} width={rect[2]} height={rect[3]} vectorEffect="non-scaling-stroke" className={depth === 0 ? 'fill-subtle stroke-muted' : 'fill-none stroke-line-strong'} strokeWidth={1} />
                ))}
            </g>
        </svg>
    );
};

/** Folds toggled by hand, less `key`'s where it was folded: it follows the window shown again. */
function unfolded<K>(was: ReadonlyMap<K, boolean>, key: K): ReadonlyMap<K, boolean> {
    return was.get(key) === false ? new Map([ ...was ].filter(([ each ]) => each !== key)) : was;
}

/** A window the theme changes is marked, as nitro-studio marks a template changed from Habbo's: amber, and green for one of the theme's own. */
const ChangedDot = ({ own }: { own: boolean }) => (
    <span title={own ? 'This theme\'s own window' : 'This theme changes it'} className={cx('size-1.5 shrink-0 rounded-full', own ? 'bg-emerald-500' : 'bg-amber-500')} />
);

interface WindowRowProps {
    index: TemplateIndex;
    windows: readonly StudioWindow[];
    window: StudioWindow;
    /** The window's own row: its badge or outline, its name. */
    children: ReactNode;
    /** Whether it is the window shown, the part of it drawn by itself in its place, and the part of it holding the pick. */
    current: boolean;
    part: string | null;
    picked: string | null;
    /** The parts the search found in it, all of them while nothing is searched; whether the window was found by itself. */
    found: { itself: boolean; parts: string[] };
    searching: boolean;
    /** Its drawn-inside list opened or folded by hand. */
    toggled: boolean | undefined;
    onToggle: (open: boolean) => void;
    patched: ReadonlySet<string>;
    /** The room screen's row, which heads the list: taller, its badge in place of an outline. */
    large?: boolean;
    title: string;
    onPick: (id: string) => void;
    onPickPart: (id: string, part: string) => void;
}

/**
 * A window of the list, and under it what is drawn inside it (its list rows, grid items, page layouts,
 * a piece of the room screen): a press on one draws it by itself, with its layers. The list opens by hand, while a
 * search finds the window only by a part, when one of its parts is shown or holds the pick, and for a
 * window that is nothing but its parts (the room screen) while it is shown. The part drawn and the one
 * holding the pick are marked; the row of the one picked (else the one drawn, else the window) is the
 * list's current one.
 */
const WindowRow = ({ index, windows, window, children, current, part, picked, found, searching, toggled, onToggle, patched, large, title, onPick, onPickPart }: WindowRowProps) => {
    const listed = useMemo(() => (searching && found.parts.length ? found.parts : window.parts)
        .map(id => ({ id, name: templateName(index, windows, id) }))
        .sort((a, b) => a.name.localeCompare(b.name)), [ index, windows, window.parts, found.parts, searching ]);
    const shownPart = picked ?? part;
    const open = !!listed.length && (toggled ?? ((searching && !found.itself) || (current && (!!shownPart || !window.template))));
    // The list's current row: that part while it is listed, else the window's own.
    const currentPart = open && listed.some(entry => entry.id === shownPart) ? shownPart : null;

    return (
        <li>
            <div className={cx('flex items-center transition-colors', large ? 'rounded-lg' : 'rounded-md', current ? 'bg-accent-soft text-accent' : 'hover:bg-subtle')}>
                <button
                    type="button"
                    title={title}
                    aria-current={current && !currentPart ? 'true' : undefined}
                    className={cx('flex min-w-0 flex-1 scroll-my-8 items-center gap-2 px-1.5 text-left', large ? 'py-1.5' : 'py-1 text-[12px]', current && !large && 'font-medium')}
                    onClick={() => onPick(window.id)}
                >
                    {children}
                </button>
                {listed.length > 0 && (
                    <button
                        type="button"
                        aria-expanded={open}
                        aria-label={`What is drawn inside ${window.name}`}
                        title={`Drawn inside: ${plural(listed.length, 'part')}${searching && found.parts.length ? ' the search found' : ''}`}
                        onClick={() => onToggle(!open)}
                        className={cx('mr-0.5 flex h-6 shrink-0 items-center gap-0.5 rounded px-1 text-[10.5px] tabular-nums', current ? 'text-accent/80 hover:bg-accent/10' : 'text-muted hover:bg-line/60 hover:text-ink')}
                    >
                        {listed.length}
                        {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                    </button>
                )}
            </div>
            {open && (
                <ul aria-label={`Drawn inside ${window.name}`} className="mb-1 ml-[18px] border-l border-dashed border-line pl-1.5">
                    {listed.map(({ id, name }) => {
                        const shown = (id === part) || (id === picked);

                        return (
                            <li key={id}>
                                <button
                                    type="button"
                                    title={id}
                                    aria-current={id === currentPart ? 'true' : undefined}
                                    className={cx('flex w-full scroll-my-8 items-center gap-2 rounded-md px-1.5 py-[3px] text-left text-[11.5px] transition-colors', shown ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-subtle hover:text-ink')}
                                    onClick={() => onPickPart(window.id, id)}
                                >
                                    <Thumbnail template={index.templates[id]} />
                                    <span className="min-w-0 flex-1 truncate">{name}</span>
                                    {patched.has(id) && <ChangedDot own={false} />}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </li>
    );
};

/**
 * The windows players see, by area as nitro-studio lists its bundles: each area opening to its
 * windows, with what players call them and their outline; an area opens while a search finds
 * something in it, or when the window shown is in it. Under each window, what is drawn inside it,
 * drawn by itself (with its layers) at a press on one. A window is found by name or by what it shows (a caption's
 * words, an element of a part drawn inside it); one the theme changes is marked, and so is a part.
 * Each pick on the canvas brings its template's row into sight: the area and the drawn-inside list
 * holding it open again where they were folded by hand, and the list scrolls to it. Its head folds
 * it, as the Skins beside it fold. Drawn again only when what it shows changes (`memo`), not at each
 * pick or pointer move on the canvas.
 */
export const WindowList = memo(({ index, windows, value, part, picked, changed, patched, canCreate, folded, onFold, onPick, onPickPart, onCreate }: {
    index: TemplateIndex;
    windows: readonly StudioWindow[];
    value: string | null;
    /** The part of the window shown that the canvas draws by itself; none while it draws the window. */
    part: string | null;
    /** The pick on the window shown (a new one at each press), by its template: the window's own, or a part drawn inside it. */
    picked: { template: string } | null;
    /** The windows the theme changes (saved or not): those its patches reach, and its own. */
    changed: ReadonlySet<string>;
    /** The templates the theme's patches reach (saved or not): a window's or a part's. */
    patched: ReadonlySet<string>;
    canCreate: boolean;
    folded: boolean;
    onFold: () => void;
    onPick: (id: string) => void;
    onPickPart: (id: string, part: string) => void;
    onCreate: () => void;
}) => {
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    // Each area opened or folded by hand; the rest open while searched, or when the window shown is theirs.
    const [ toggled, setToggled ] = useState<ReadonlyMap<string, boolean>>(new Map());
    // Each window's drawn-inside list opened or folded by hand, by window.
    const [ partsToggled, setPartsToggled ] = useState<ReadonlyMap<string, boolean>>(new Map());
    // The keys of the hotel's texts showing the words: a window showing one is found by what it shows.
    const { data: texts } = useTextSearch(words.length >= 3 ? words : '', 0);
    const shown = useMemo(() => new Set(words.length >= 3 ? texts?.items.map(item => item.key) ?? [] : []), [ texts, words ]);
    const matches = useMemo(() => new Map(windows.flatMap((window) => {
        const match = windowMatch(index, windows, window, words, shown);

        return match ? [ [ window.id, match ] as const ] : [];
    })), [ index, windows, words, shown ]);
    const found = windows.filter(window => matches.has(window.id));
    // The room screen heads the list: the HUD's windows where players see them, together.
    const hud = found.find(window => window.id === HUD_WINDOW);
    const byArea = Map.groupBy(found.filter(window => window !== hud).sort((a, b) => a.name.localeCompare(b.name)), window => window.area);
    const current = windows.find(window => window.id === value);
    const list = useRef<HTMLUListElement>(null);
    // The row to bring into sight: the part holding the pick, else the part drawn, else the window; again at each pick.
    const pickedPart = current && picked && current.parts.includes(picked.template) ? picked.template : null;
    const row = current ? `${current.id}|${pickedPart ?? part ?? ''}` : null;
    const [ revealed, setRevealed ] = useState<{ row: string | null; pick: object | null }>({ row: null, pick: null });

    // Folded by hand, the area and the drawn-inside list holding it follow the window shown again (both open for it).
    if ((row !== revealed.row) || (picked !== revealed.pick)) {
        setRevealed({ row, pick: picked });

        if (current) {
            setToggled(was => unfolded(was, current.area));

            if (pickedPart ?? part) setPartsToggled(was => unfolded(was, current.id));
        }
    }

    // Scrolled to at each pick, and when the list is shown again (below a wide screen it is a pane, hidden while the canvas is picked on).
    useEffect(() => {
        const element = list.current;

        if (!element) return;

        const bring = () => element.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
        let hidden = !element.clientHeight;
        const observer = new ResizeObserver(() => {
            if (hidden && element.clientHeight) bring();

            hidden = !element.clientHeight;
        });

        bring();
        observer.observe(element);

        return () => observer.disconnect();
    }, [ revealed, folded ]);

    const rowOf = (window: StudioWindow) => ({
        index,
        windows,
        window,
        current: window.id === value,
        part: window.id === value ? part : null,
        picked: window.id === value ? pickedPart : null,
        found: matches.get(window.id)!,
        searching: !!words,
        toggled: partsToggled.get(window.id),
        onToggle: (open: boolean) => setPartsToggled(was => new Map(was).set(window.id, open)),
        patched,
        onPick,
        onPickPart,
    });

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line pr-1.5 pl-2">
                <button type="button" aria-expanded={!folded} onClick={onFold} className="flex min-w-0 flex-1 items-center gap-1 text-left text-[12px] font-semibold">
                    {folded ? <ChevronRight className="size-3.5 shrink-0 text-muted" /> : <ChevronDown className="size-3.5 shrink-0 text-muted" />}
                    Windows
                </button>
                {canCreate && (
                    <button type="button" title="New window: one of this theme's own" aria-label="New window" data-testid="studio-new-window" onClick={onCreate} className="grid size-7 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink [&_svg]:size-4">
                        <Plus />
                    </button>
                )}
            </div>
            {!folded && (
                <>
                    <div className="shrink-0 p-2">
                        <label className="relative block">
                            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                            <input
                                type="search"
                                value={text}
                                onChange={(event) => {
                                    setText(event.target.value);
                                    setToggled(new Map());
                                    setPartsToggled(new Map());
                                }}
                                aria-label="Find a window"
                                placeholder="A window, or what it shows"
                                className="h-8 w-full rounded-md bg-subtle pr-2 pl-8 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                            />
                        </label>
                        {words && <p className="px-0.5 pt-1 text-[10.5px] text-muted">{`${found.length} of ${plural(windows.length, 'window')}${shown.size ? `, ${plural(shown.size, 'text says', 'texts say')} those words` : ''}`}</p>}
                    </div>
                    <ul ref={list} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
                        {hud && (
                            <WindowRow {...rowOf(hud)} large title="The toolbar, purse, friend bar, chat input, room tools, infostand and notifications, where players see them">
                                <AreaBadge area={hud.area} window={hud.id} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[12.5px] font-medium">{hud.name}</span>
                                    <span className={cx('block truncate text-[10.5px]', hud.id === value ? 'text-accent/80' : 'text-muted')}>Toolbar, purse, friend bar, chat, room tools…</span>
                                </span>
                            </WindowRow>
                        )}
                        {AREAS.filter(area => byArea.has(area)).map((area) => {
                            const list = byArea.get(area)!;
                            const open = toggled.get(area) ?? (!!words || current?.area === area || (area === OWN_WINDOWS_AREA));
                            const edited = list.filter(window => changed.has(window.id)).length;

                            return (
                                <li key={area}>
                                    <button
                                        type="button"
                                        aria-expanded={open}
                                        onClick={() => setToggled(was => new Map(was).set(area, !open))}
                                        className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-subtle"
                                    >
                                        <AreaBadge area={area} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[12.5px] font-medium">{area}</span>
                                            <span className="block truncate text-[10.5px] text-muted">{`${plural(list.length, 'window')}${edited ? `, ${edited} changed` : ''}`}</span>
                                        </span>
                                        {open ? <ChevronDown className="size-3.5 shrink-0 text-muted" /> : <ChevronRight className="size-3.5 shrink-0 text-muted" />}
                                    </button>
                                    {open && (
                                        <ul aria-label={area} className="mb-1.5 ml-[15px] border-l border-line pl-1.5">
                                            {list.map(window => (
                                                <WindowRow key={window.id} {...rowOf(window)} title={window.id}>
                                                    <Thumbnail template={window.template} />
                                                    <span className="min-w-0 flex-1 truncate">{window.name}</span>
                                                    {changed.has(window.id) && <ChangedDot own={area === OWN_WINDOWS_AREA} />}
                                                </WindowRow>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                            );
                        })}
                        {!hud && !byArea.size && <li className="px-2 py-1.5 text-[12px] text-muted">Nothing matches.</li>}
                    </ul>
                </>
            )}
        </div>
    );
});
