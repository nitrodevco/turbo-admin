import { AppWindow, ChevronDown, ChevronRight, Palette, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useTextSearch } from '#/api/gamedata';
import { type HotelPatch, usePatches } from '#/api/noCode';
import { type Plugin, usePluginContributions, usePlugins } from '#/api/plugins';
import { type SkinMap, type TemplateIndex, useSkinMap, useTemplateIndex, windowOf } from '#/api/windows';
import { useWorkingOn } from '#/appearance/workingOn';
import { Button, ButtonLink, EmptyState, ErrorNotice, IconButton, Loading, TextLink } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { useFillHeight } from '#/lib/fillHeight';
import { plural } from '#/lib/plural';
import { useSize } from '#/lib/width';
import { flatElements, windowName } from '#/pages/appearance/studio/windows';
import { DesignPreview } from '#/preview/DesignPreview';

import { PatchEditor, PatchRow } from '../PatchesPage';
import { ReportCounts, ReportWords } from '../PatchReports';
import { patchIssues } from '../reportKinds';
import { WindowTree } from '../WindowTree';
import { libraryAbout, libraryLabel, libraryLook, libraryOf, NITRO_LIBRARY } from './libraries';

/** The game's desktop the preview draws on, which the canvas fits. */
const DESKTOP = { width: 1008, height: 640 };

/** Around the board on the canvas, and its name over it. */
const CANVAS_PADDING = 28;
const BOARD_LABEL = 24;

/** The skins each element of a window draws, by its key. */
const skinsByKey = (skins: SkinMap | undefined, id: string) => {
    const found = new Map<string, string[]>();

    for (const [ skin, entry ] of Object.entries(skins?.skins ?? {})) {
        for (const key of entry.windows[id] ?? []) found.set(key, [ ...(found.get(key) ?? []), skin ]);
    }

    return found;
};

/** Whether a window has the words: in its id, its name, or an element's key, name, caption or text key - or shows a text the words found. */
const matches = (index: TemplateIndex, id: string, words: string, shown: ReadonlySet<string>) => {
    if (!words) return true;

    if (id.toLowerCase().includes(words) || windowName(index, id).toLowerCase().includes(words)) return true;

    const found = windowOf(index, id);

    return !!found && flatElements(found.elements).some(element => [ element.key, element.name, element.caption, ...(element.texts ?? []) ].some(value => value?.toLowerCase().includes(words))
        || element.texts?.some(text => shown.has(text)));
};

/** A library's badge: its icon in its colour. */
const LibraryBadge = ({ library }: { library: string }) => {
    const { icon: Icon, tone } = libraryLook(library);

    return <span aria-hidden className={cx('grid size-5 shrink-0 place-items-center rounded-md text-white shadow-sm [&_svg]:size-3', tone)}><Icon /></span>;
};

/**
 * The windows by the bundle each ships in, as nitro-studio's template editor lists them: each
 * library a badge, a name and what it is for, opening to its windows (a frame marked, one the
 * theme worked on patches marked amber); found by name, an element, a text key or a shown text.
 */
const BundleList = ({ index, value, patched, onPick }: { index: TemplateIndex; value: string | null; patched: ReadonlySet<string>; onPick: (id: string) => void }) => {
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    // The keys of the hotel's texts showing the words: a window showing one is found by what it shows.
    const { data: texts } = useTextSearch(words.length >= 3 ? words : '', 0);
    const shown = useMemo(() => new Set(words.length >= 3 ? texts?.items.map(item => item.key) ?? [] : []), [ texts, words ]);
    // Each library opened or folded by hand; the rest open while searched, or when the window shown is in it.
    const [ toggled, setToggled ] = useState<ReadonlyMap<string, boolean>>(new Map());
    const all = useMemo(() => [ ...Object.keys(index.templates).map(id => ({ id, nitro: false })), ...Object.keys(index.frames).map(id => ({ id, nitro: true })) ], [ index ]);
    const found = useMemo(() => all.filter(each => matches(index, each.id, words, shown)), [ all, index, words, shown ]);
    const byLibrary = [ ...Map.groupBy(found, each => libraryOf(each.id, each.nitro)) ].sort(([ a ], [ b ]) => (a === NITRO_LIBRARY ? 1 : b === NITRO_LIBRARY ? -1 : libraryLabel(a).localeCompare(libraryLabel(b))));
    const current = value ? all.find(each => each.id === value) : undefined;
    const currentLibrary = current ? libraryOf(current.id, current.nitro) : null;
    const list = useRef<HTMLUListElement>(null);

    // The window opened (by a link, a skin's "drawn by") brought into sight in its library.
    useEffect(() => {
        if (value) list.current?.querySelector(`[data-window="${CSS.escape(value)}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [ value ]);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
                <span className="text-[12px] font-semibold">Bundles</span>
                <span className="text-[10.5px] text-muted tabular-nums">{plural(all.length, 'window')}</span>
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
                        aria-label="Find windows"
                        placeholder="Window, element or text"
                        className="h-8 w-full rounded-md bg-subtle pr-2 pl-8 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                    />
                </label>
                {words && <p className="px-0.5 pt-1 text-[10.5px] text-muted">{`${found.length} of ${plural(all.length, 'window')}${shown.size ? `, ${plural(shown.size, 'text shows', 'texts show')} those words` : ''}`}</p>}
            </div>
            <ul ref={list} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
                {byLibrary.map(([ library, windows ]) => {
                    const open = toggled.get(library) ?? (!!words || library === currentLibrary);
                    const changed = windows.filter(each => patched.has(each.id)).length;

                    return (
                        <li key={library}>
                            <button
                                type="button"
                                aria-expanded={open}
                                title={library === NITRO_LIBRARY ? undefined : `${library}.nitro`}
                                onClick={() => setToggled(was => new Map(was).set(library, !open))}
                                className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-subtle"
                            >
                                <LibraryBadge library={library} />
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                                        <span className="truncate">{libraryLabel(library)}</span>
                                        {changed > 0 && <span title={`The theme worked on patches ${plural(changed, 'window')} of it`} className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                                    </span>
                                    <span className="block truncate text-[10.5px] text-muted">{`${libraryAbout(library) ?? library} · ${windows.length}`}</span>
                                </span>
                                {open ? <ChevronDown className="size-3.5 shrink-0 text-muted" /> : <ChevronRight className="size-3.5 shrink-0 text-muted" />}
                            </button>
                            {open && (
                                <ul aria-label={libraryLabel(library)} className="mb-1.5 ml-[15px] border-l border-line pl-1.5">
                                    {windows.sort((a, b) => windowName(index, a.id).localeCompare(windowName(index, b.id))).map(each => (
                                        <li key={each.id}>
                                            <button
                                                type="button"
                                                title={each.id}
                                                data-window={each.id}
                                                aria-current={each.id === value ? 'true' : undefined}
                                                onClick={() => onPick(each.id)}
                                                className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-[12px] transition-colors', each.id === value ? 'bg-accent-soft font-medium text-accent' : 'hover:bg-subtle')}
                                            >
                                                {each.nitro || index.templates[each.id]?.elements[0]?.tag === 'frame' ? <AppWindow className="size-3 shrink-0 text-amber-500" /> : <span className="size-3 shrink-0" />}
                                                <span className="min-w-0 flex-1 truncate">{windowName(index, each.id)}</span>
                                                {patched.has(each.id) && <span title="The theme worked on patches it" className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
                {!byLibrary.length && <li className="px-2 py-1.5 text-[12px] text-muted">Nothing matches.</li>}
            </ul>
        </div>
    );
};

/** One plugin's patches on a window, with what players' clients report of them. */
const PluginWindowPatches = ({ plugin, id }: { plugin: Plugin; id: string }) => {
    const { data } = usePluginContributions(plugin.key);
    const patches = data?.items.filter(item => item.kind === 'template-patch' && item.name === id) ?? [];
    const issues = patchIssues(data?.clientIssues).filter(issue => issue.subject === id);

    if (patches.length === 0 && issues.length === 0) return null;

    return (
        <li className="flex flex-col gap-1 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-ui">
                <span className="font-medium">{plugin.name ?? plugin.key}</span>
                {patches.map(patch => <span key={patch.name} className="text-xs text-muted">{patch.detail}</span>)}
                <span className="ml-auto flex items-center gap-2">
                    <ReportCounts issues={issues} />
                    <TextLink to={`/appearance/studio?${new URLSearchParams({ tab: 'settings', theme: plugin.key })}`}>Theme</TextLink>
                </span>
            </div>
            <ReportWords issues={issues} />
        </li>
    );
};

type Side = 'elements' | 'patches';

/**
 * The window open, as nitro-studio's template editor lays one out: a bar naming it (its bundle, its
 * file, its size) with the Theme studio a click away, the window drawn by the game on a dotted canvas
 * - an element pointed at in the tree outlined there, one clicked there marked in the tree - and
 * beside it its elements as a patch names them (a key picked starts a patch on it) and the patches on
 * it with what clients report. A patch made or opened is edited in the canvas's place, with its own
 * preview.
 */
const WindowDetail = ({ index, skins, id }: { index: TemplateIndex; skins: SkinMap | undefined; id: string }) => {
    const found = windowOf(index, id);
    const nitro = !index.templates[id];
    const library = libraryOf(id, nitro);
    const { key: target } = useWorkingOn();
    const { data: hotel } = usePatches(target);
    const hotelIssues = patchIssues(usePluginContributions(hotel?.key ?? '').data?.clientIssues);
    const { data: plugins } = usePlugins();
    const [ draft, setDraft ] = useState<HotelPatch | null>(null);
    const [ editing, setEditing ] = useState<string | null>(null);
    const [ hovered, setHovered ] = useState<string | null>(null);
    const [ picked, setPicked ] = useState<string | null>(null);
    const [ side, setSide ] = useState<Side>('elements');
    const [ canvas, canvasRef ] = useSize();
    const bySkin = useMemo(() => skinsByKey(skins, id), [ skins, id ]);
    const own = hotel?.patches.filter(patch => patch.template === id) ?? [];
    const others = plugins?.plugins.filter(plugin => plugin.state === 'loaded' && plugin.key !== hotel?.key) ?? [];
    const opened = draft ?? own.find(patch => patch.id === editing) ?? null;
    const zoom = Math.max(0.2, Math.min(1, canvas.width > 0 ? (canvas.width - (CANVAS_PADDING * 2)) / DESKTOP.width : 1, canvas.height > 0 ? (canvas.height - (CANVAS_PADDING * 2) - BOARD_LABEL) / DESKTOP.height : 1));
    const start = (key: string) => {
        setEditing(null);
        setDraft({ id: '', name: `${id.split('/').pop() ?? id} ${key || 'window'}`, template: id, order: null, ops: [ { element: key, set: {} } ], disabled: false });
    };
    const close = () => {
        setDraft(null);
        setEditing(null);
    };

    if (!found) return <div className="grid place-items-center p-6 xl:col-span-2"><EmptyState>{`The client has no window ${id}.`}</EmptyState></div>;

    return (
        <>
            <section aria-label="The window" className="flex min-h-[28rem] min-w-0 flex-col max-xl:border-b max-xl:border-line">
                <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
                    <LibraryBadge library={library} />
                    <div className="min-w-0 flex-1 leading-tight">
                        <h2 className="truncate text-[13px] font-semibold">{windowName(index, id)}</h2>
                        <p className="truncate text-[10.5px] text-muted">
                            <span className="font-mono">{id}</span>
                            {nitro ? ' · drawn by Nitro itself: a patch reaches its root \'\'' : ` · ${found.width}×${found.height}`}
                        </p>
                    </div>
                    <ButtonLink small to={`/appearance/studio?${new URLSearchParams({ window: id })}`} icon={<Palette />}>Theme studio</ButtonLink>
                    {hotel?.canManage && <Button small icon={<Plus />} onClick={() => start('')}>New patch</Button>}
                </div>
                {opened
                    ? (
                            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <h3 className="text-sm font-semibold">{draft ? 'A new patch on this window' : `Editing ${opened.name}`}</h3>
                                    <IconButton small label="Back to the window" icon={<X />} className="ml-auto" onClick={close} />
                                </div>
                                <PatchEditor key={opened.id || JSON.stringify(opened.ops)} patch={opened} onDone={close} />
                            </div>
                        )
                    : (
                            <div className="relative min-h-0 flex-1">
                                <div
                                    ref={canvasRef}
                                    className="absolute inset-0 overflow-auto bg-[#e9e9ec] dark:bg-[#141417]"
                                    style={{ backgroundImage: 'radial-gradient(circle, rgba(120,120,135,0.28) 1px, transparent 1.2px)', backgroundSize: '20px 20px' }}
                                >
                                    <div className="grid min-h-full w-max min-w-full place-items-center" style={{ padding: CANVAS_PADDING }}>
                                        <DesignPreview board={windowName(index, id)} template={id} zoom={zoom} highlight={hovered} onSelect={selection => setPicked(selection.key)} />
                                    </div>
                                </div>
                            </div>
                        )}
            </section>
            <aside aria-label="Its elements and patches" className="flex min-h-0 flex-col xl:border-l xl:border-line">
                <div role="tablist" aria-label="Show" className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-2">
                    {([ [ 'elements', 'Elements' ], [ 'patches', `Patches${own.length ? ` · ${own.length}` : ''}` ] ] as const).map(([ value, label ]) => (
                        <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={side === value}
                            onClick={() => setSide(value)}
                            className={cx('h-7 rounded-md px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors', side === value ? 'bg-subtle text-ink' : 'text-muted hover:text-ink')}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto max-xl:max-h-[60dvh]">
                    {side === 'elements' && (
                        <div className="p-2">
                            {hotel?.canManage && <p className="px-1 pb-1.5 text-[11px] text-muted">An element&apos;s key starts a patch on it; pointing at a row outlines it on the canvas.</p>}
                            <WindowTree elements={found.elements} skinsOf={key => bySkin.get(key) ?? []} onPick={hotel?.canManage ? start : undefined} selected={picked} onHover={setHovered} />
                        </div>
                    )}
                    {side === 'patches' && (
                        <>
                            <ul className="divide-y divide-line text-sm">
                                {own.map(patch => (
                                    <PatchRow
                                        key={patch.id}
                                        patch={patch}
                                        issues={hotelIssues}
                                        canManage={!!hotel?.canManage}
                                        open={false}
                                        onToggle={() => {
                                            setDraft(null);
                                            setEditing(editing === patch.id ? null : patch.id);
                                        }}
                                        onWindow={false}
                                        className={cx('px-3 py-2.5', editing === patch.id && 'bg-accent-soft')}
                                    />
                                ))}
                                {others.map(plugin => <PluginWindowPatches key={plugin.key} plugin={plugin} id={id} />)}
                            </ul>
                            {own.length === 0 && <p className="p-3 text-xs text-muted">{`No patch of ${hotel ? 'the theme worked on' : 'yours'} changes this window yet: pick an element's key under Elements to start one.`}</p>}
                        </>
                    )}
                </div>
            </aside>
        </>
    );
};

/**
 * Windows as the client has them, laid out as nitro-studio's template editor: the bundles on the
 * left, the window drawn by the game in the middle, its elements and patches on the right, in one
 * frame that reaches the window's bottom. `?id=<template>` opens one (a skin's "drawn by" links).
 */
export const WindowsTab = () => {
    const { data: index, error } = useTemplateIndex();
    const { data: skins } = useSkinMap();
    const { data: hotel } = usePatches(useWorkingOn().key);
    const [ params, setParams ] = useSearchParams();
    const id = params.get('id');
    const fill = useFillHeight<HTMLDivElement>('(min-width: 80rem)');
    const patched = useMemo(() => new Set((hotel?.patches ?? []).filter(patch => !patch.disabled).map(patch => patch.template)), [ hotel ]);

    if (error) return <ErrorNotice error={error} />;

    if (!index) return <Loading />;

    return (
        <div ref={fill} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card xl:grid xl:h-(--fill-height) xl:grid-cols-[16.5rem_minmax(0,1fr)_22rem] [&>*]:min-h-0">
            <aside aria-label="Bundles" className="flex flex-col max-xl:h-80 max-xl:border-b max-xl:border-line xl:border-r xl:border-line">
                <BundleList index={index} value={id} patched={patched} onPick={each => setParams(previous => ({ ...Object.fromEntries(previous), id: each }), { replace: true })} />
            </aside>
            {id
                ? <WindowDetail key={id} index={index} skins={skins} id={id} />
                : (
                        <div className="grid place-items-center bg-[#e9e9ec] p-6 xl:col-span-2 dark:bg-[#141417]" style={{ backgroundImage: 'radial-gradient(circle, rgba(120,120,135,0.28) 1px, transparent 1.2px)', backgroundSize: '20px 20px' }}>
                            <div className="grid max-w-sm place-items-center gap-2 rounded-2xl border border-line bg-surface p-6 text-center shadow-pop">
                                <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-5"><AppWindow /></span>
                                <p className="text-sm font-semibold">Pick a window</p>
                                <p className="text-ui text-muted">{`${plural(Object.keys(index.templates).length + Object.keys(index.frames).length, 'window')} by the bundle each ships in: open one to see its elements as a patch names them, the patches on it, and how clients report them.`}</p>
                            </div>
                        </div>
                    )}
        </div>
    );
};
