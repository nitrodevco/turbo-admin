import { useQueryClient } from '@tanstack/react-query';
import { AppWindow, ChevronDown, ChevronRight, Copy, Frame, History, Layers as LayersIcon, Paintbrush, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { type DataWindowFile, dataWindowNameOf, type DataWindowTemplate, dataWindowTemplateId, usePluginWindows, useRemoveWindow, useSaveWindow } from '#/api/dataWindows';
import { useSaveText } from '#/api/gamedata';
import { type HotelPatch, type PluginStyle, usePatches, usePluginFonts, usePluginStyles, useRemovePatch, useSavePatch, useStyleChange, useThemeTexts, useThemeTextsChange } from '#/api/noCode';
import { readWindowsAgain, useSkinMap, useTemplateIndex } from '#/api/windows';
import { styleDraft, windowOfStyle } from '#/appearance/styleValues';
import { folderOf, useWorkingOn } from '#/appearance/workingOn';
import { WorkingOnPicker } from '#/appearance/WorkingOnPicker';
import { ask } from '#/components/confirm';
import { ImagePicker } from '#/components/ImagePicker';
import { useSaved } from '#/components/SaveFeedback';
import { toast, toastError } from '#/components/toast';
import { Ago, Button, ErrorNotice, Loading, PageBody, PageHeader, TextLink } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { cx } from '#/lib/cx';
import { useFillHeight } from '#/lib/fillHeight';
import { plural } from '#/lib/plural';
import { useStableCallback } from '#/lib/stableCallback';
import { createStore } from '#/lib/store';
import { DESIGN_DESKTOP } from '#/preview/designDesktop';
import { type DesignArea, type DesignDraft, DesignPreview, type DesignPreviewControls, type DesignRects, type DesignState } from '#/preview/DesignPreview';

import { ChangesTab } from './ChangesTab';
import { DataWindowCard } from './DataWindowCard';
import { OWN_WINDOWS_AREA, ownWindowFiles, windowNameOf, withOwnWindows } from './dataWindows';
import { clearDraft, readDraft, writeDraft } from './drafts';
import { CanvasBar, CanvasHints } from './editor/CanvasBar';
import { CanvasMenu } from './editor/CanvasMenu';
import { CanvasViewport } from './editor/CanvasViewport';
import { EditorOverlay } from './editor/EditorOverlay';
import { EditorToolbar, type EditorView } from './editor/EditorToolbar';
import { Layers } from './editor/Layers';
import { MoreProperties } from './editor/MoreProperties';
import type { Picked } from './editor/picked';
import { MenuItem, MenuRule } from './editor/Popover';
import { walk } from './editor/tree';
import { useWindowEditor } from './editor/useWindowEditor';
import { useCanvasView, useCanvasZoom, type ZoomAction, zoomStep } from './editor/zoom';
import { Inspector } from './Inspector';
import { Section } from './inspector/fields';
import { NewWindowDialog } from './NewWindowDialog';
import { useReplacing } from './skins/replacing';
import { SkinCanvas } from './skins/SkinCanvas';
import { SkinInspector } from './skins/SkinInspector';
import { SkinList } from './skins/SkinList';
import { ALL_PICTURES, skinView } from './skins/skinParts';
import { SkinToolbar } from './skins/SkinToolbar';
import { draftCount, type Studio, StudioContext, type StudioDraft, type StudioSelection, useDraftHistory } from './studio';
import { ThemeSettings } from './ThemeSettings';
import { WindowList } from './WindowList';
import { HUD_WINDOW, studioWindows, templateName } from './windows';

/** The inspector's tabs: the picked element, the theme's own settings, and everything it changes (the patches on what is drawn first). */
const TABS = [ { value: 'design', label: 'Design' }, { value: 'settings', label: 'Theme settings' }, { value: 'changes', label: 'Changes' } ];

/** How long after a change the draft is written into the browser: a run of typing is written once. */
const KEEP_DELAY_MS = 400;

/** No sprite replaced: one object, so a pane drawn from it is not drawn again for a new empty one. */
const NO_REPLACED: Readonly<Record<string, string>> = {};

/** For this long after a window opens, Fit follows its size while the view is the one fitted. */
const REFIT_WITHIN_MS = 1500;

/** How wide the skins are laid out on the canvas (their styles wrap within it), which "Fit" fits across it. */
const SKIN_BOARD_WIDTH = 960;

/** The keys worth knowing on the skins' canvas. */
const SKIN_HINTS: [ string, string ][] = [ [ 'Click', 'pick' ], [ 'Drag', 'move' ], [ 'Wheel', 'move' ], [ 'Ctrl wheel', 'zoom' ], [ 'Shift 1', 'fit' ] ];

/** The dotted board a canvas with nothing to move draws on: the moving canvas's, still. */
const STILL_DOTS = { backgroundImage: 'radial-gradient(circle, rgba(120,120,135,0.28) 1px, transparent 1.2px)', backgroundSize: '20px 20px' };

/** Below a wide screen the editor's columns are panes, one shown at a time (`PaneBar`), as nitro-studio's are. */
type Pane = 'windows' | 'skins' | 'layers' | 'canvas' | 'inspector';

const PANES: Record<Pane, { label: string; icon: ReactNode }> = {
    windows: { label: 'Windows', icon: <AppWindow /> },
    skins: { label: 'Skins', icon: <Paintbrush /> },
    layers: { label: 'Layers', icon: <LayersIcon /> },
    canvas: { label: 'Canvas', icon: <Frame /> },
    inspector: { label: 'Inspector', icon: <SlidersHorizontal /> },
};

/** The panes' switcher, over the editor below a wide screen. */
const PaneBar = ({ panes, pane, onPane }: { panes: Pane[]; pane: Pane; onPane: (pane: Pane) => void }) => (
    <div role="tablist" aria-label="Panes" className="flex shrink-0 gap-1 border-b border-line bg-subtle/60 p-1 xl:hidden">
        {panes.map(entry => (
            <button
                key={entry}
                type="button"
                role="tab"
                aria-selected={pane === entry}
                onClick={() => onPane(entry)}
                className={cx('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md text-[12.5px] font-medium transition [&_svg]:size-4', pane === entry ? 'bg-surface text-ink shadow-sm' : 'text-muted')}
            >
                {PANES[entry].icon}
                <span className="max-sm:sr-only">{PANES[entry].label}</span>
            </button>
        ))}
    </div>
);

/** The theme's first patch on a template, the one the studio edits: one that is on before one that is off. */
const patchOn = (patches: readonly HotelPatch[], template: string) => patches.find(patch => patch.template === template && !patch.disabled) ?? patches.find(patch => patch.template === template);

const opsOf = (patch: HotelPatch | undefined): readonly unknown[] => (Array.isArray(patch?.ops) ? patch.ops as unknown[] : []);

/** A record without one key. */
function without<T>(record: Record<string, T>, key: string): Record<string, T> {
    return Object.fromEntries(Object.entries(record).filter(([ name ]) => name !== key));
}

/** The canvas with no window or skin open: what to do, on the dotted board. */
const Welcome = ({ windows, changed }: { windows: number; changed: number }) => (
    <div className="grid max-w-sm place-items-center gap-2 rounded-2xl border border-line bg-surface p-6 text-center shadow-pop">
        <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-5"><AppWindow /></span>
        <p className="text-sm font-semibold">Pick a window or a skin</p>
        <p className="text-ui text-muted">{`${plural(windows, 'window')} players see, by area on the left${changed ? `; this theme changes ${changed}` : ''}, and the skins they are drawn with under them. Open one, click anything in it, and change it on the right.`}</p>
    </div>
);

/**
 * Theme studio: one place to restyle the game, laid out as nitro-studio's template editor. On the
 * left the windows by area (the theme's own first), each with the parts drawn inside it, and the
 * skins they are drawn with (by part, and every picture of the theme sheet); in the middle the
 * window, or the part picked under it, drawn by the game, with its content, on a canvas under the
 * editor's bar - or the skins picked, on the same board; on the right the layers of what is drawn
 * (or of the part holding what is picked), folded by their head, over the inspector for what is
 * picked (anything in the window, the parts other templates draw inside it too, or a skin with its
 * sprites and the windows drawing it), the theme's settings (its colours, fonts and art) and
 * everything it changes by window. Every change
 * to a window is a draft, drawn at once, undone with Undo and written into the theme by Save; a
 * sprite replaced is saved as it is. Sync reads the client's windows and skins again.
 */
export const ThemeStudioPage = () => {
    const [ params, setParams ] = useSearchParams();
    const hubTabs = useHubTabs('themes');
    const working = useWorkingOn();
    const theme = working.key;
    const intoTheme = !working.hotel;
    // Patches was a tab of its own: what it showed heads Changes now.
    const askedTab = params.get('tab') === 'patches' ? 'changes' : params.get('tab');
    const tab = TABS.some(each => each.value === askedTab) ? askedTab! : 'design';
    const asked = params.get('window');
    // The skins on the canvas in place of a window (`?skin=`: every picture, a part's styles or one style), while no window is open.
    const askedSkin = params.get('skin');
    const state = params.get('state') ?? undefined;
    const { data: gameIndex, error } = useTemplateIndex();
    const history = useDraftHistory();
    const draft = history.draft;
    // The theme's own windows (defined as data) are listed, drawn and edited as the game's are.
    const ownWindows = usePluginWindows(theme).data?.windows;
    const index = useMemo(() => (gameIndex ? withOwnWindows(gameIndex, theme, ownWindows, draft.windows) : undefined), [ gameIndex, theme, ownWindows, draft.windows ]);
    const windows = useMemo(() => (index ? studioWindows(index) : []), [ index ]);
    // A part asked for (a link from Texts or Template patches names the template) is shown in the window it is drawn inside.
    const windowId = asked && index && !windows.some(window => window.id === asked)
        ? (index.parts?.[asked]?.windows[0] ?? windows.find(window => window.parts.includes(asked))?.id ?? asked)
        : asked;
    // The states the client draws windows in (the catalogue's pages), as its preview host says them.
    const [ hostStates, setHostStates ] = useState<Record<string, DesignState[]>>({});
    const listed = windows.find(window => window.id === windowId);
    const shownWindow = listed && !listed.states.length && hostStates[listed.id] ? { ...listed, states: hostStates[listed.id]! } : listed;
    // A part of the window drawn on the canvas by itself (its own template): picked under the window, or the part a link asked for.
    const askedPart = params.get('part') ?? (asked !== windowId ? asked : null);
    const part = askedPart && shownWindow?.parts.includes(askedPart) ? askedPart : null;
    // What the canvas draws: that part, else the window.
    const drawn = part ?? windowId;
    const { data: patchData, error: patchError } = usePatches(theme);
    const { data: read } = usePluginStyles(theme);
    const ownFonts = usePluginFonts(theme).data?.fonts;
    // Where the theme's files are as clients load them: what a relative picture in a draft is read against.
    const filesBase = patchData?.base ?? undefined;
    const hotelFonts = usePluginFonts('hotel').data?.fonts;
    const fonts = useMemo(() => [ ...(ownFonts ?? []), ...(theme === 'hotel' ? [] : hotelFonts ?? []) ], [ ownFonts, hotelFonts, theme ]);
    // A theme's own file: each value is its default, its own where it names one (as Style properties had it).
    const styles = useMemo<PluginStyle[]>(() => (read && intoTheme
        ? read.styles.map(style => ({ ...style, value: style.default, changed: style.origin === theme, origin: style.origin === theme ? read.extends : style.origin }))
        : read?.styles ?? []), [ read, intoTheme, theme ]);
    const unsaved = draftCount(draft);
    const [ selection, setSelection ] = useState<StudioSelection | null>(null);
    const [ rects, setRects ] = useState<DesignRects | null>(null);
    // What of the game's desktop the board shows: the window, once the client has drawn it.
    const [ area, setArea ] = useState<DesignArea | null>(null);
    // The board's area for what is drawn now; the whole desktop until the client has drawn it.
    const drawnArea = (area && (area.template === drawn)) ? area : null;
    const [ base, setBase ] = useState(false);
    // The element pointed at, on the canvas or in Layers (a store: the overlay and Layers read it, so a pointer move does not
    // draw this page again); the canvas's right-click menu, where it opened (on the screen, and `at` in the overlay's pixels).
    const [ hovered ] = useState(() => createStore<Picked | null>(null));
    const setHovered = hovered.set;
    const [ menu, setMenu ] = useState<{ x: number; y: number; at: { x: number; y: number } } | null>(null);
    const closeMenu = () => {
        setMenu(null);
        setHovered(null);
    };
    // The theme whose kept draft was answered (brought back, discarded, or replaced by a change made here): offered no more.
    const [ answered, setAnswered ] = useState<string | null>(null);
    // The canvas's zoom and pan, as nitro-studio's editor keeps them.
    const canvasView = useCanvasView();
    // The zoom alone: a pan draws the canvas again, not this page.
    const zoom = useCanvasZoom(canvasView);
    // From a laptop up the editor reaches the window's bottom, its columns scrolling inside it.
    const fill = useFillHeight<HTMLDivElement>();
    const [ creating, setCreating ] = useState(false);
    const saveWindow = useSaveWindow(theme);
    const removeWindow = useRemoveWindow(theme);
    const ownFiles = useMemo(() => ownWindowFiles(theme, ownWindows, draft.windows), [ theme, ownWindows, draft.windows ]);
    const shownOwn = dataWindowNameOf(theme, windowId);
    const ownFile = shownOwn ? ownFiles[`${theme}/${shownOwn}`] : undefined;
    const controls = useRef<DesignPreviewControls | null>(null);
    // A click on the editor's overlay asks the client what is there: whether it adds to the picked ones.
    const additivePick = useRef(false);
    const [ view, setView ] = useState<EditorView>({ rects: false, names: false, tags: false, snapToOthers: true });
    const savePatch = useSavePatch(theme);
    const removePatch = useRemovePatch(theme);
    const styleChange = useStyleChange(theme, intoTheme);
    const saveText = useSaveText();
    // A theme's texts are its own file's (drawn for its players over the hotel's); the hotel's are Gamedata > Texts'.
    const themeTexts = useThemeTexts(theme, intoTheme).data?.texts;
    const themeTextsChange = useThemeTextsChange(theme);
    const saved = useSaved();
    const [ saving, setSaving ] = useState(false);
    const patches = useMemo(() => patchData?.patches ?? [], [ patchData ]);
    const canManage = !!patchData?.canManage;
    // The pane picked for the window open; a window opened shows itself on the canvas.
    const skin = windowId ? null : askedSkin;
    const { data: skins, error: skinsError } = useSkinMap();
    const { replacing } = useReplacing();
    const replaced = replacing?.replaced ?? NO_REPLACED;
    // Windows and Skins on the left, and Layers on the right, each folded by its head.
    const [ folded, setFolded ] = useState({ windows: false, skins: false, layers: false });
    const queryClient = useQueryClient();
    const [ syncing, setSyncing ] = useState(false);
    // What the canvas shows, a window or the skins: its pane picked; one opened shows itself on the canvas.
    const shownKey = windowId ?? skin;
    const [ chosenPane, setChosenPane ] = useState<{ window: string | null; pane: Pane } | null>(null);
    const pane: Pane = chosenPane?.window === shownKey ? chosenPane.pane : shownKey ? 'canvas' : 'windows';
    const paneClass = (of: Pane) => (pane === of ? 'max-xl:flex-1' : 'max-xl:hidden');

    // The templates the theme's patches reach (saved or not), a window's or a part's; the same set while they are the same
    // ones (a drag changes the draft at each move, not what it reaches), so the window list is not drawn again for it.
    const patchedKey = useMemo(() => {
        const templates = new Set(patches.filter(patch => !patch.disabled && opsOf(patch).length).map(patch => patch.template));

        for (const [ template, ops ] of Object.entries(draft.patches)) {
            if (ops.length) templates.add(template);
            else templates.delete(template);
        }

        return JSON.stringify([ ...templates ].sort());
    }, [ patches, draft.patches ]);
    const patched = useMemo(() => new Set(JSON.parse(patchedKey) as string[]), [ patchedKey ]);

    // The windows the theme changes: those its patches reach (or a part drawn inside them), and its own.
    const changed = useMemo(() => new Set(windows.filter(window => window.area === OWN_WINDOWS_AREA || patched.has(window.id) || window.parts.some(each => patched.has(each))).map(window => window.id)), [ patched, windows ]);

    const setParam = (changes: Record<string, string | null>) => setParams((previous) => {
        const next = new URLSearchParams(previous);

        for (const [ name, value ] of Object.entries(changes)) {
            if (value === null) next.delete(name);
            else next.set(name, value);
        }

        return next;
    }, { replace: true });

    // A link names the theme to work on (the Themes page's Edit, a plugin's Theme settings): work on it.
    const linkedTheme = params.get('theme');

    useEffect(() => {
        if (!linkedTheme) return;

        working.setKey(linkedTheme);
        setParam({ theme: null });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
    }, [ linkedTheme ]);

    useEffect(() => {
        if (!unsaved) return;

        const onLeave = (event: BeforeUnloadEvent) => event.preventDefault();

        window.addEventListener('beforeunload', onLeave);

        return () => window.removeEventListener('beforeunload', onLeave);
    }, [ unsaved ]);

    // The panes' callbacks keep their identity (`useStableCallback`, `useCallback`): a memoised pane is drawn again for what
    // it shows, not each time the page is (a pick, a pointer over the canvas, a drag's every move).

    /** A window shown: itself, or one of the parts drawn inside it by itself; the window shown already keeps its state and what is picked. */
    const showWindow = useStableCallback((id: string, inside: string | null) => {
        if (id === windowId) {
            setParam({ window: id, part: inside, skin: null });

            return;
        }

        setSelection(null);
        setHovered(null);
        setParam({ window: id, state: null, part: inside, skin: null });
    });

    const pickWindow = useStableCallback((id: string) => showWindow(id, null));

    /** The skins on the canvas (every picture, a part's styles or one style), in place of the window open. */
    const pickSkin = useStableCallback((value: string) => {
        setSelection(null);
        setHovered(null);
        setParam({ skin: value, window: null, part: null, state: null });
    });

    const foldWindows = useCallback(() => setFolded(was => ({ ...was, windows: !was.windows })), []);
    const foldSkins = useCallback(() => setFolded(was => ({ ...was, skins: !was.skins })), []);
    const startCreating = useStableCallback(() => setCreating(true));

    // Sync: the client's windows and skins read again, past the server's kept copy, after a new client is deployed.
    const sync = async () => {
        setSyncing(true);

        try {
            await readWindowsAgain(queryClient);
            toast('Synced: the client\'s windows and skins, as it serves them now.');
        } catch (failure) {
            toastError(failure);
        } finally {
            setSyncing(false);
        }
    };

    // A change made answers the offer of a kept draft: the new draft is the one kept from then on.
    const change = (next: (was: StudioDraft) => StudioDraft, group?: string) => {
        if (answered !== theme) setAnswered(theme);

        history.change(next, group);
    };

    const studio: Studio = {
        theme,
        themeName: working.name,
        intoTheme,
        canManage,
        window: windowId,
        drawn,
        index,
        selection,
        select: setSelection,
        ops: template => draft.patches[template] ?? opsOf(patchOn(patches, template)),
        changeOps: (template, next, group) => change(was => ({ ...was, patches: next === undefined ? without(was.patches, template) : { ...was.patches, [template]: next } }), group),
        changeManyOps: (next, group) => change(was => ({ ...was, patches: { ...was.patches, ...next } }), group),
        styles,
        style: name => (name in draft.styles ? draft.styles[name]! : styles.find(style => style.name === name)?.value ?? null),
        setStyle: (name, value, group) => change(was => ({ ...was, styles: value === undefined ? without(was.styles, name) : { ...was.styles, [name]: value } }), group),
        text: key => draft.texts[key],
        setText: (key, value, group) => change(was => ({ ...was, texts: value === undefined ? without(was.texts, key) : { ...was.texts, [key]: value } }), group),
        rects,
        pick: (x, y) => controls.current?.pick(x, y),
    };

    // `index` here is the merged one `studio.index` carries (the theme's own windows in it): read directly, as the compiler
    // refuses reading `studio` (it holds the preview's controls ref) during render.
    const editor = useWindowEditor(studio, index, shownWindow?.parts ?? [], template => templateName(index, windows, template));
    // What Layers does with the editor, the same functions from render to render.
    const pickLayer = useStableCallback(editor.pick);
    const pickLayers = useStableCallback((picked: Picked[]) => editor.pickMany(picked, false));
    const hideLayer = useStableCallback(editor.hide);
    const moveLayer = useStableCallback(editor.reorder);

    // The theme as players would get it with the draft saved: its patches with the draft's in their place, its style values, the texts.
    const previewDraft = useMemo<DesignDraft>(() => {
        const files = patches.filter(patch => !patch.disabled && !(patch.template in draft.patches)).map(patch => ({ template: patch.template, ops: patch.ops, order: patch.order }));

        for (const [ template, ops ] of Object.entries(draft.patches)) {
            if (ops.length) files.push({ template, ops, order: patchOn(patches, template)?.order ?? null });
        }

        // Working on a theme, its saved defaults are drawn too (players get them from its files); the hotel's values are the client's already.
        const values: Record<string, string> = intoTheme ? Object.fromEntries(styles.filter(style => style.changed && style.value !== null).map(style => [ style.name, style.value! ])) : {};

        for (const [ name, value ] of Object.entries(draft.styles)) {
            const reset = styles.find(style => style.name === name)?.default ?? null;

            if (value !== null) values[name] = value;
            else if (reset !== null) values[name] = reset;
            else delete values[name];
        }

        const drawn = styleDraft(theme, styles, values, fonts);

        return { patches: { [theme]: { patches: files, ...(filesBase ? { base: filesBase } : {}) } }, styles: drawn.styles, variables: drawn.variables ?? [], texts: intoTheme ? { ...themeTexts, ...draft.texts } : draft.texts, windows: ownFiles };
    }, [ patches, draft, styles, fonts, theme, intoTheme, themeTexts, filesBase, ownFiles ]);

    const changeWindow = (name: string, file: DataWindowFile | null, group?: string) => change(was => ({ ...was, windows: { ...was.windows, [name]: file } }), group);

    const createWindow = (name: string, file: DataWindowFile) => {
        changeWindow(name, file);
        setSelection(null);
        setParam({ window: dataWindowTemplateId(theme, name), state: null, tab: null });
    };

    const save = async () => {
        setSaving(true);

        try {
            for (const [ template, ops ] of Object.entries(draft.patches)) {
                const first = patchOn(patches, template);

                if (!ops.length) {
                    for (const patch of patches.filter(each => each.template === template)) await removePatch.mutateAsync(patch.id);
                } else {
                    const name = windows.find(window => window.id === template)?.name ?? template.split('/').pop() ?? template;

                    await savePatch.mutateAsync(first ? { ...first, ops } : { id: '', name, template, order: null, ops, disabled: false });
                }
            }

            for (const [ name, value ] of Object.entries(draft.styles)) await styleChange.mutateAsync({ name, value });

            if (!intoTheme) for (const [ key, value ] of Object.entries(draft.texts)) await saveText.mutateAsync({ key, value });
            else if (Object.keys(draft.texts).length) await themeTextsChange.mutateAsync(draft.texts);

            // The theme's own windows: each written whole, or deleted.
            for (const [ name, file ] of Object.entries(draft.windows)) {
                if (file) await saveWindow.mutateAsync({ name, file });
                else if (ownWindows?.some(window => window.name === name)) await removeWindow.mutateAsync(name);
            }

            history.clear();
            saved(`${plural(unsaved, 'change')} to ${working.name}`);
        } catch (failure) {
            toastError(failure);
        } finally {
            setSaving(false);
        }
    };

    const discard = () => ask({ title: `Drop ${plural(unsaved, 'unsaved change')}?`, confirm: 'Discard', danger: true }, history.clear);

    // The draft is kept in this browser as it changes (`drafts.ts`), and let go of once it is saved, discarded or undone to
    // nothing. `keeping` is the theme this page keeps one for; `pending` writes what the last change has not written yet.
    const keeping = useRef<string | null>(null);
    const pending = useRef<(() => void) | null>(null);

    useEffect(() => {
        if (!unsaved) {
            pending.current = null;

            if (keeping.current === theme) {
                clearDraft(theme);
                keeping.current = null;
            }

            return;
        }

        keeping.current = theme;

        const write = () => {
            pending.current = null;
            writeDraft(theme, { draft, at: Date.now(), base: Object.fromEntries(Object.keys(draft.patches).map(template => [ template, JSON.stringify(opsOf(patchOn(patches, template))) ])) });
        };

        pending.current = write;

        const timer = window.setTimeout(write, KEEP_DELAY_MS);

        return () => window.clearTimeout(timer);
    }, [ draft, unsaved, theme, patches ]);

    // Leaving the page: the last change is kept too.
    useEffect(() => () => pending.current?.(), []);

    // Kept from before, for the theme worked on: offered back until it is answered.
    const kept = useMemo(() => (answered === theme ? null : readDraft(theme)), [ theme, answered ]);
    const offered = kept && !unsaved && draftCount(kept.draft) > 0 ? kept : null;
    // The windows saved since they were kept: bringing them back puts these over what was saved.
    const savedSince = offered ? Object.entries(offered.base).filter(([ template, ops ]) => JSON.stringify(opsOf(patchOn(patches, template))) !== ops).map(([ template ]) => template) : [];

    // The skins shown move and zoom on the canvas but every picture, a list to scroll.
    const skinBoard = !!skin && skin !== ALL_PICTURES;

    /**
     * What the canvas shows, fitted in it: the window's board, or the skins' board across it from the top. Until the client
     * has drawn a window its board is the whole desktop, hidden: that is centred at 100%, where most windows rest once they
     * are drawn, so the canvas does not open small and jump to 100% (the room screen is the desktop, and is fitted as it is).
     */
    const fitShown = () => (windowId ? canvasView.fit(drawnArea?.box ?? DESIGN_DESKTOP, (!drawnArea && (drawn !== HUD_WINDOW)) ? { least: 1 } : {}) : skinBoard ? canvasView.fit({ width: SKIN_BOARD_WIDTH, height: 1 }, { top: true }) : false);

    /** A zoom picked in a bar's menu or by a key: in or out a step, Fit, or a zoom by name. */
    const zoomCanvas = (action: ZoomAction) => {
        if (action === 'fit') fitShown();
        else if (action === 'in' || action === 'out') canvasView.zoomTo(was => zoomStep(was, action === 'in' ? 1 : -1) ?? was);
        else canvasView.zoomTo(action);
    };

    // What opens is fitted in once, as nitro-studio fits a template it opens (a skin's part, not each style of it), once the canvas has a size.
    const fitKey = drawn ?? (skinBoard ? (skinView(skin) as { part: string }).part : null);
    const fittedKey = useRef<string | null>(null);
    // The window whose own box was fitted since it opened (the board shrinks from the desktop to the window once the client has
    // drawn it), and when it opened.
    const windowFitted = useRef<string | null>(null);
    const openedAt = useRef(0);

    useEffect(() => {
        if (!fitKey || fittedKey.current === fitKey) return;

        const frame = requestAnimationFrame(() => {
            if (!fitShown()) return;

            fittedKey.current = fitKey;
            windowFitted.current = null;
            openedAt.current = performance.now();
        });

        return () => cancelAnimationFrame(frame);
    });

    // What the keys reach, as it is at this render: the editor, Save (with whether there is anything to save), and the zoom.
    const keys = useRef({ editor, save, canSave: false, zoomCanvas });

    useEffect(() => {
        keys.current = { editor, save, canSave: !!unsaved && !saving && canManage, zoomCanvas };
    });

    // What the board shows of the window fitted as it shows it (the preview says it once the box has settled, as it fades the
    // board in: the window's own box, or the desktop for one with none), and again as its size changes for a moment after it opens while the view is the one fitted: a box can pass for
    // longer than the preview waits (a frame before its content is laid out). After that, or once the view is moved or
    // zoomed, a change made to the window leaves the view where it is.
    useEffect(() => {
        if (!drawnArea) return;

        const settling = (performance.now() - openedAt.current < REFIT_WITHIN_MS) && canvasView.isFitted();

        if ((windowFitted.current === drawnArea.template) && !settling) return;

        const template = drawnArea.template;
        const frame = requestAnimationFrame(() => {
            windowFitted.current = template;
            keys.current.zoomCanvas('fit');
        });

        return () => cancelAnimationFrame(frame);
    }, [ drawnArea, drawn, canvasView ]);

    const { undo, redo } = history;

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const { editor: tools, save: write, canSave } = keys.current;

            // Ctrl+S saves from anywhere, a field included: the browser's own "save page" is never what is meant here.
            if ((event.ctrlKey || event.metaKey) && (event.key.toLowerCase() === 's')) {
                event.preventDefault();

                if (canSave) void write();

                return;
            }

            if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return;

            if (event.key === 'Escape') {
                tools.clear();

                return;
            }

            // Shift+1 fits what is shown into the canvas, Shift+0 draws it at its size (by the key, whatever the layout types).
            if (event.shiftKey && !(event.ctrlKey || event.metaKey || event.altKey) && (event.code === 'Digit1' || event.code === 'Digit0')) {
                event.preventDefault();
                keys.current.zoomCanvas(event.code === 'Digit1' ? 'fit' : 1);

                return;
            }

            // Arrow keys nudge the picked elements a pixel, ten with shift; Delete takes them out.
            const step = event.shiftKey ? 10 : 1;
            const arrows: Record<string, [ number, number ]> = { ArrowLeft: [ -step, 0 ], ArrowRight: [ step, 0 ], ArrowUp: [ 0, -step ], ArrowDown: [ 0, step ] };
            const arrow = arrows[event.key];

            if (arrow && tools.selected.length) {
                event.preventDefault();
                tools.nudge(arrow[0], arrow[1]);

                return;
            }

            if ((event.key === 'Delete') && tools.selected.length) {
                event.preventDefault();
                tools.remove();

                return;
            }

            if (!(event.ctrlKey || event.metaKey)) return;

            const key = event.key.toLowerCase();

            if ((key === 'z') && !event.shiftKey) undo();
            else if ((key === 'y') || ((key === 'z') && event.shiftKey)) redo();
            else if (key === 'd') tools.duplicate();
            else if ((key === 'c') && tools.selected.length) tools.copy();
            else if (key === 'v') tools.paste();
            else return;

            event.preventDefault();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [ undo, redo ]);

    // A style's control used: the window it restyles is shown.
    const showWindowOf = (style: PluginStyle) => {
        const target = windowOfStyle(index, style);

        if (target && target !== windowId) pickWindow(target);
    };

    // Another theme picked at the top: this one's unsaved changes are kept in the browser (offered back when it is worked on
    // again), and the other's draft starts empty.
    const pickTheme = (key: string) => {
        if (unsaved) {
            pending.current?.();
            toast(`${plural(unsaved, 'unsaved change')} to ${working.name} kept in this browser: they come back when you work on it again.`);
        }

        keeping.current = null;
        history.clear();
        setSelection(null);
        setHovered(null);
        setAnswered(null);
        working.setKey(key);
    };

    // The pick on the window shown: the Windows list marks its template; when that is not the one drawn (a part drawn inside
    // it, a piece of the room screen), the canvas sets it apart and the client outlines the pick there.
    const windowPick = selection?.window === windowId ? selection : null;
    const pickedIn = windowPick && (windowPick.template !== drawn) ? windowPick.template : null;
    // Layers shows one tree: the part drawn; else, on the window, the part holding what is picked, or the window's own.
    const treeOf = (template: string | null | undefined) => editor.trees.find(({ tree }) => tree.template === template);
    const layered = treeOf(part) ?? treeOf(selection?.window === windowId ? selection.template : null) ?? treeOf(windowId);
    const ownLayers = !!treeOf(windowId);
    // A part's layers shown: the way back to the window (drawn again, nothing picked in the part), unless it has no layers of its own (the room screen's pieces while it is drawn).
    const backToWindow = !!part || (!!layered && (layered.tree.template !== windowId) && ownLayers);
    const layerCount = layered ? walk(layered.tree.roots).length : 0;
    // Changes' head: the theme's saved patches on what is drawn, and its unsaved ops there.
    const ownPatches = drawn ? patches.filter(patch => patch.template === drawn) : [];
    const draftOps = drawn ? draft.patches[drawn] : undefined;
    const savedOn = drawn ? patchOn(patches, drawn) : undefined;
    const panes: Pane[] = windowId ? [ 'windows', 'skins', 'canvas', 'layers', 'inspector' ] : skin ? [ 'windows', 'skins', 'canvas', 'inspector' ] : [ 'windows', 'skins', 'inspector' ];

    return (
        <StudioContext value={studio}>
            <PageHeader title="Theme studio" tabs={hubTabs} description={`Saves into ${folderOf(theme)}; players see a change as it is saved.`}>
                <Button variant="secondary" icon={<RefreshCw className={cx(syncing && 'animate-spin')} />} disabled={syncing} title="Read the client's windows and skins again, after a new client is deployed" onClick={() => void sync()}>{syncing ? 'Syncing…' : 'Sync'}</Button>
                <WorkingOnPicker header onPick={pickTheme} />
            </PageHeader>
            <PageBody wide still className="flex flex-col gap-3">
                {error && <ErrorNotice error={error} />}
                {patchError && <ErrorNotice error={patchError} />}
                {!index && !error && <Loading />}
                {index && (
                    <div
                        ref={fill}
                        data-unsaved={unsaved}
                        className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card max-lg:-mx-2 max-lg:h-[calc(100dvh-11rem)] max-lg:min-h-[28rem] lg:h-(--fill-height)"
                    >
                        {offered && (
                            <div role="status" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-warn-line bg-warn-soft px-3 py-2 text-[12.5px]" data-testid="kept-draft">
                                <History aria-hidden className="size-4 shrink-0 text-warn" />
                                <span className="min-w-0 flex-1">
                                    <span className="font-medium">{`${plural(draftCount(offered.draft), 'unsaved change')} to ${working.name} kept in this browser`}</span>
                                    <span className="text-muted">
                                        {' - from '}
                                        <Ago at={new Date(offered.at).toISOString()} />
                                        .
                                    </span>
                                    {savedSince.length > 0 && <span className="block text-warn">{`Saved since in ${savedSince.map(template => templateName(index, windows, template)).join(', ')}: bringing them back puts these changes over what was saved.`}</span>}
                                </span>
                                <Button
                                    small
                                    onClick={() => {
                                        history.change(offered.draft);
                                        setAnswered(theme);
                                    }}
                                >
                                    Bring them back
                                </Button>
                                <Button
                                    small
                                    variant="ghost"
                                    onClick={() => {
                                        clearDraft(theme);
                                        setAnswered(theme);
                                    }}
                                >
                                    Discard
                                </Button>
                            </div>
                        )}
                        <PaneBar panes={panes} pane={pane} onPane={next => setChosenPane({ window: shownKey, pane: next })} />
                        <div className="flex min-h-0 flex-1 flex-col xl:grid xl:grid-cols-[16.5rem_minmax(0,1fr)_21rem] [&>*]:min-h-0">
                            <aside aria-label="Windows and skins" className={cx('flex min-h-0 flex-col xl:border-r xl:border-line', pane !== 'windows' && pane !== 'skins' ? 'max-xl:hidden' : 'max-xl:flex-1')}>
                                <div className={cx('flex min-h-0 flex-col xl:border-b xl:border-line', folded.windows ? 'xl:flex-none' : 'xl:flex-[1_1_40%]', paneClass('windows'))}>
                                    <WindowList index={index} windows={windows} value={windowId} part={part} picked={windowPick} changed={changed} patched={patched} canCreate={canManage} folded={folded.windows} onFold={foldWindows} onPick={pickWindow} onPickPart={showWindow} onCreate={startCreating} />
                                </div>
                                <div className={cx('flex min-h-0 flex-col', folded.skins ? 'xl:flex-none' : 'xl:flex-[1_1_30%]', paneClass('skins'))}>
                                    <SkinList skins={skins} replaced={replaced} value={skin} folded={folded.skins} onFold={foldSkins} onPick={pickSkin} />
                                </div>
                            </aside>
                            <section aria-label="Canvas" className={cx('flex min-h-0 min-w-0 flex-col', shownKey ? paneClass('canvas') : 'max-xl:hidden')}>
                                {windowId && (
                                    <>
                                        <EditorToolbar
                                            name={part ? templateName(index, windows, part) : (shownWindow?.name ?? windowId)}
                                            area={shownWindow?.area}
                                            window={drawn ?? windowId}
                                            unsaved={unsaved}
                                            base={base}
                                            onBase={setBase}
                                            editor={editor}
                                            view={view}
                                            onView={setView}
                                            canEdit={canManage}
                                            history={history}
                                            zoom={zoom}
                                            onZoom={zoomCanvas}
                                            states={part ? [] : shownWindow?.states ?? []}
                                            state={state}
                                            onState={next => setParam({ state: next })}
                                            saving={saving}
                                            onSave={() => void save()}
                                            more={close => (
                                                <>
                                                    {ownFile && shownOwn && (
                                                        <>
                                                            <MenuItem
                                                                icon={<Copy />}
                                                                label="Duplicate window"
                                                                disabled={!canManage}
                                                                onClick={() => {
                                                                    close();
                                                                    createWindow(windowNameOf(`${ownFile.title} copy`, Object.keys(ownFiles).map(id => id.slice(theme.length + 1))), { ...ownFile, title: `${ownFile.title} (copy)` });
                                                                }}
                                                            />
                                                            <MenuItem
                                                                icon={<Trash2 />}
                                                                label="Delete window"
                                                                danger
                                                                disabled={!canManage}
                                                                onClick={() => {
                                                                    close();
                                                                    ask({ title: `Delete the window "${ownFile.title}"?`, confirm: 'Delete', danger: true }, () => {
                                                                        changeWindow(shownOwn, null);
                                                                        setParam({ window: null });
                                                                    });
                                                                }}
                                                            />
                                                            <MenuRule />
                                                        </>
                                                    )}
                                                    <MenuItem
                                                        icon={<Plus />}
                                                        label="New window"
                                                        disabled={!canManage}
                                                        onClick={() => {
                                                            close();
                                                            setCreating(true);
                                                        }}
                                                    />
                                                    <MenuRule />
                                                    <MenuItem
                                                        icon={<X />}
                                                        label="Discard unsaved changes"
                                                        danger
                                                        disabled={!unsaved || saving}
                                                        onClick={() => {
                                                            close();
                                                            discard();
                                                        }}
                                                    />
                                                </>
                                            )}
                                        />
                                        {drawn === HUD_WINDOW && (
                                            <p className="shrink-0 border-b border-line bg-subtle/60 px-3 py-1.5 text-[11.5px] text-muted" data-testid="hud-hint">
                                                {'Every piece is its own window: click it, or pick it under Room screen in Windows, to change it. To move a whole piece, pick "the window" at the top of its layers and drag it. The chat bubbles are chat styles: '}
                                                <TextLink inline to="/appearance/chat-bubbles">Chat bubbles</TextLink>
                                                .
                                            </p>
                                        )}
                                    </>
                                )}
                                {skin && <SkinToolbar value={skin} skins={skins} replaced={replaced} zoom={zoom} onZoom={zoomCanvas} />}
                                <div className="relative min-h-0 flex-1">
                                    {(windowId || skinBoard)
                                        ? (
                                                <CanvasViewport canvas={canvasView} onEmptyClick={windowId ? editor.clear : undefined}>
                                                    {windowId
                                                        ? (
                                                                <div data-canvas-solid>
                                                                    <DesignPreview
                                                                        board={part ? templateName(index, windows, part) : (shownWindow?.name ?? windowId)}
                                                                        base={base}
                                                                        template={drawn ?? windowId}
                                                                        state={part ? undefined : (state ?? shownWindow?.states[0]?.id)}
                                                                        zoom={zoom}
                                                                        draft={previewDraft}
                                                                        owner={theme}
                                                                        selected={selection?.key ?? null}
                                                                        selectedIn={pickedIn ?? undefined}
                                                                        controls={controls}
                                                                        onRects={setRects}
                                                                        onStates={setHostStates}
                                                                        onBoxes={editor.onBoxes}
                                                                        onArea={setArea}
                                                                        onSelect={(picked) => {
                                                                            const additive = additivePick.current;
                                                                            const template = picked.part ?? drawn ?? windowId;

                                                                            additivePick.current = false;

                                                                            // Shift- or ctrl-clicked when picked already: it leaves the picked ones, the studio's pick stays.
                                                                            if ((picked.key !== null) && !editor.pressed({ template, key: picked.key }, additive)) return;

                                                                            setSelection({ window: windowId, template, key: picked.key, tag: picked.tag, name: picked.name, ...(picked.element ? { element: picked.element } : {}), ...(picked.path ? { path: picked.path } : {}), style: picked.style ?? null, caption: picked.caption ?? null, ...(picked.texts ? { texts: picked.texts } : {}) });
                                                                        }}
                                                                        overlay={(
                                                                            <EditorOverlay
                                                                                elements={editor.elements}
                                                                                selected={editor.selected}
                                                                                hovered={hovered}
                                                                                apart={pickedIn ? { template: pickedIn, name: templateName(index, windows, pickedIn) } : null}
                                                                                area={drawnArea?.box ?? { x: 0, y: 0, ...DESIGN_DESKTOP }}
                                                                                scale={zoom}
                                                                                onHover={setHovered}
                                                                                onMenu={(x, y, at) => setMenu({ x, y, at })}
                                                                                show={view}
                                                                                snapToOthers={view.snapToOthers}
                                                                                canEdit={canManage}
                                                                                onPick={(x, y, additive) => {
                                                                                    additivePick.current = additive;
                                                                                    controls.current?.pick(x, y);
                                                                                }}
                                                                                onMarquee={editor.pickMany}
                                                                                onMove={editor.move}
                                                                                onResize={editor.resize}
                                                                                onDrop={editor.drop}
                                                                            />
                                                                        )}
                                                                    />
                                                                </div>
                                                            )
                                                        : (skinsError
                                                                ? <ErrorNotice error={skinsError} />
                                                                : (
                                                                        <div data-canvas-origin className="origin-top-left" style={{ width: SKIN_BOARD_WIDTH, transform: zoom === 1 ? undefined : `scale(${zoom})` }}>
                                                                            <SkinCanvas value={skin!} skins={skins} replaced={replaced} onPick={pickSkin} />
                                                                        </div>
                                                                    ))}
                                                </CanvasViewport>
                                            )
                                        : (
                                                <div className="absolute inset-0 overflow-auto bg-[#e9e9ec] dark:bg-[#141417]" style={STILL_DOTS}>
                                                    {skin
                                                        ? <div className="flex min-h-full flex-col items-center p-8"><SkinCanvas value={skin} skins={skins} replaced={replaced} onPick={pickSkin} /></div>
                                                        : <div className="grid min-h-full place-items-center p-8"><Welcome windows={windows.length} changed={changed.size} /></div>}
                                                </div>
                                            )}
                                    {windowId && <CanvasBar editor={editor} canEdit={canManage} base={base} />}
                                    {skinBoard && !windowId && <CanvasHints hints={SKIN_HINTS} />}
                                    {menu && windowId && !base && <CanvasMenu at={menu} under={menu.at} editor={editor} canEdit={canManage} onHover={setHovered} onClose={closeMenu} />}
                                </div>
                            </section>
                            <aside aria-label="Layers and inspector" className={cx('flex min-h-0 flex-col xl:border-l xl:border-line', pane !== 'layers' && pane !== 'inspector' ? 'max-xl:hidden' : 'max-xl:flex-1')}>
                                {windowId && (
                                    <div className={cx('flex min-h-0 flex-col', folded.layers ? 'xl:flex-none' : 'xl:flex-[1_1_40%] xl:border-b xl:border-line', paneClass('layers'))}>
                                        <div className={cx('flex h-10 shrink-0 items-center gap-1.5 border-b border-line pl-2', backToWindow ? 'pr-1.5' : 'pr-3')}>
                                            <button type="button" aria-expanded={!folded.layers} onClick={() => setFolded(was => ({ ...was, layers: !was.layers }))} className="flex min-w-0 flex-1 items-center gap-1 text-left text-[12px] font-semibold">
                                                {folded.layers ? <ChevronRight className="size-3.5 shrink-0 text-muted" /> : <ChevronDown className="size-3.5 shrink-0 text-muted" />}
                                                <span className="shrink-0">Layers</span>
                                                {layered && (layered.tree.template !== windowId) && <span className="ml-0.5 min-w-0 truncate text-[11px] font-normal text-muted" title={layered.tree.template}>{`of ${templateName(index, windows, layered.tree.template)}`}</span>}
                                            </button>
                                            <span className="shrink-0 text-[10.5px] text-muted tabular-nums">{layerCount || ''}</span>
                                            {backToWindow && (
                                                <button
                                                    type="button"
                                                    title={part ? 'Back to the window: drawn, with its own layers' : 'The window\'s own layers: nothing picked'}
                                                    aria-label="The window's own layers"
                                                    onClick={() => {
                                                        editor.clear();

                                                        if (part) pickWindow(windowId);
                                                    }}
                                                    className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink [&_svg]:size-3.5"
                                                >
                                                    <X />
                                                </button>
                                            )}
                                        </div>
                                        {!folded.layers && (
                                            <div className="min-h-0 flex-1 overflow-y-auto">
                                                {layered
                                                    ? <Layers tree={layered.tree} label={layered.label} selected={editor.selected} hovered={hovered} onHover={setHovered} canEdit={canManage} onSelect={pickLayer} onSelectMany={pickLayers} onHidden={hideLayer} onMove={moveLayer} />
                                                    : <p className="p-3 text-[12px] text-muted">{editor.trees.length ? 'Pick what is drawn inside it under its name in Windows, or click it on the canvas.' : 'The game draws this window itself: pick its parts on the canvas.'}</p>}
                                            </div>
                                        )}
                                    </div>
                                )}
                                <div className={cx('flex min-h-0 flex-col xl:flex-[1_1_60%]', paneClass('inspector'))}>
                                    <div role="tablist" aria-label="Inspector" className="flex h-10 shrink-0 items-center gap-0.5 border-b border-line px-1.5">
                                        {TABS.map(each => (
                                            <button
                                                key={each.value}
                                                type="button"
                                                role="tab"
                                                aria-selected={tab === each.value}
                                                onClick={() => setParam({ tab: each.value === 'design' ? null : each.value })}
                                                className={cx('h-7 rounded-md px-2 text-[12px] font-medium whitespace-nowrap transition-colors', tab === each.value ? 'bg-subtle text-ink' : 'text-muted hover:text-ink')}
                                            >
                                                {each.label}
                                            </button>
                                        ))}
                                    </div>
                                    <div role="tabpanel" aria-label={TABS.find(each => each.value === tab)!.label} className="min-h-0 flex-1 overflow-y-auto">
                                        {tab === 'design' && skin && <SkinInspector value={skin} skins={skins} replacing={replacing} nameOf={each => templateName(index, windows, each)} onPick={pickSkin} onOpenWindow={pickWindow} />}
                                        {tab === 'design' && !skin && (
                                            <>
                                                {ownFile && shownOwn && (
                                                    <Section title="This theme's window">
                                                        <DataWindowCard
                                                            theme={theme}
                                                            name={shownOwn}
                                                            file={ownFile}
                                                            others={Object.entries(ownFiles).map(([ id, file ]) => ({ name: id.slice(theme.length + 1), title: file.title })).filter(other => other.name !== shownOwn)}
                                                            canManage={canManage}
                                                            onChange={(file, group) => changeWindow(shownOwn, file, group)}
                                                        />
                                                    </Section>
                                                )}
                                                <Inspector editor={editor} />
                                                <MoreProperties editor={editor} />
                                            </>
                                        )}
                                        {tab === 'settings' && <ThemeSettings fonts={fonts} onWindow={showWindowOf} />}
                                        {tab === 'changes' && (
                                            <ChangesTab
                                                index={index}
                                                windows={windows}
                                                patches={patches}
                                                draft={draft}
                                                focus={windowId && drawn ? { window: windowId, template: drawn, own: ownPatches, savedOn, draftOps, parts: shownWindow?.parts ?? [], onDraw: inside => showWindow(windowId, inside) } : undefined}
                                                onJump={pickWindow}
                                            />
                                        )}
                                    </div>
                                </div>
                            </aside>
                        </div>
                    </div>
                )}
            </PageBody>
            <ImagePicker
                open={!!editor.picturing}
                title="The new image's picture"
                accept={{ shapes: [ 'plugin' ], plugin: theme, usedIn: 'theme.patch' }}
                value=""
                onPick={editor.setPicture}
                onClose={() => editor.setPicture(null)}
            />
            <NewWindowDialog
                open={creating}
                onClose={() => setCreating(false)}
                theme={theme}
                taken={Object.keys(ownFiles).map(id => id.slice(theme.length + 1))}
                windows={windows.filter(window => !dataWindowNameOf(theme, window.id))}
                source={async template => (await controls.current?.source(template) ?? null) as DataWindowTemplate | null}
                onCreate={createWindow}
            />
        </StudioContext>
    );
};
