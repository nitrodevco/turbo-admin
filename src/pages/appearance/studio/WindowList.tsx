import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useTextSearch } from '#/api/gamedata';
import type { TemplateIndex, WindowElement, WindowTemplate } from '#/api/windows';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';

import { AreaBadge } from './AreaBadge';
import { OWN_WINDOWS_AREA } from './dataWindows';
import { AREAS, HUD_WINDOW, type StudioWindow, windowMatches } from './windows';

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

/** A window the theme changes is marked, as nitro-studio marks a template changed from Habbo's: amber, and green for one of the theme's own. */
const ChangedDot = ({ own }: { own: boolean }) => (
    <span title={own ? 'This theme\'s own window' : 'This theme changes it'} className={cx('size-1.5 shrink-0 rounded-full', own ? 'bg-emerald-500' : 'bg-amber-500')} />
);

/**
 * The windows players see, by area as nitro-studio lists its bundles: each area opening to its
 * windows, with what players call them and their outline; an area opens while a search finds
 * something in it, or when the window shown is in it. A window is found by name or by what it shows
 * (a caption's words, an element of a part drawn inside it); one the theme changes is marked.
 */
export const WindowList = ({ index, windows, value, changed, canCreate, onPick, onCreate }: {
    index: TemplateIndex;
    windows: readonly StudioWindow[];
    value: string | null;
    /** The windows the theme changes (saved or not): those its patches reach, and its own. */
    changed: ReadonlySet<string>;
    canCreate: boolean;
    onPick: (id: string) => void;
    onCreate: () => void;
}) => {
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    // Each area opened or folded by hand; the rest open while searched, or when the window shown is theirs.
    const [ toggled, setToggled ] = useState<ReadonlyMap<string, boolean>>(new Map());
    // The keys of the hotel's texts showing the words: a window showing one is found by what it shows.
    const { data: texts } = useTextSearch(words.length >= 3 ? words : '', 0);
    const shown = useMemo(() => new Set(words.length >= 3 ? texts?.items.map(item => item.key) ?? [] : []), [ texts, words ]);
    const found = useMemo(() => windows.filter(window => windowMatches(index, window, words, shown)), [ index, windows, words, shown ]);
    // The room screen heads the list: the HUD's windows where players see them, together.
    const hud = found.find(window => window.id === HUD_WINDOW);
    const byArea = Map.groupBy(found.filter(window => window !== hud).sort((a, b) => a.name.localeCompare(b.name)), window => window.area);
    const current = windows.find(window => window.id === value);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line pr-1.5 pl-3">
                <span className="text-[12px] font-semibold">Windows</span>
                {canCreate && (
                    <button type="button" title="New window: one of this theme's own" aria-label="New window" data-testid="studio-new-window" onClick={onCreate} className="grid size-7 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink [&_svg]:size-4">
                        <Plus />
                    </button>
                )}
            </div>
            <div className="shrink-0 p-2">
                <label className="relative block">
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                    <input
                        type="search"
                        value={text}
                        onChange={(event) => {
                            setText(event.target.value);
                            setToggled(new Map());
                        }}
                        aria-label="Find a window"
                        placeholder="A window, or what it shows"
                        className="h-8 w-full rounded-md bg-subtle pr-2 pl-8 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                    />
                </label>
                {words && <p className="px-0.5 pt-1 text-[10.5px] text-muted">{`${found.length} of ${plural(windows.length, 'window')}${shown.size ? `, ${plural(shown.size, 'text says', 'texts say')} those words` : ''}`}</p>}
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
                {hud && (
                    <li>
                        <button
                            type="button"
                            title="The toolbar, purse, friend bar, chat input, room tools, infostand and notifications, where players see them"
                            aria-current={hud.id === value ? 'true' : undefined}
                            className={cx('flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left', hud.id === value ? 'bg-accent-soft text-accent' : 'hover:bg-subtle')}
                            onClick={() => onPick(hud.id)}
                        >
                            <AreaBadge area={hud.area} window={hud.id} />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-medium">{hud.name}</span>
                                <span className={cx('block truncate text-[10.5px]', hud.id === value ? 'text-accent/80' : 'text-muted')}>Toolbar, purse, friend bar, chat, room tools…</span>
                            </span>
                        </button>
                    </li>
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
                                        <li key={window.id}>
                                            <button
                                                type="button"
                                                title={window.id}
                                                aria-current={window.id === value ? 'true' : undefined}
                                                className={cx('flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12px] transition-colors', window.id === value ? 'bg-accent-soft font-medium text-accent' : 'hover:bg-subtle')}
                                                onClick={() => onPick(window.id)}
                                            >
                                                <Thumbnail template={window.template} />
                                                <span className="min-w-0 flex-1 truncate">{window.name}</span>
                                                {changed.has(window.id) && <ChangedDot own={area === OWN_WINDOWS_AREA} />}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
                {!hud && !byArea.size && <li className="px-2 py-1.5 text-[12px] text-muted">Nothing matches.</li>}
            </ul>
        </div>
    );
};
