import { CornerDownRight, RotateCcw, Undo2 } from 'lucide-react';

import type { HotelPatch, PluginStyle } from '#/api/noCode';
import { type TemplateIndex, useSkinMap } from '#/api/windows';
import { isSkinArt, skinOfOverlay, skinsLink, windowOfStyle } from '#/appearance/styleValues';
import { Badge, EmptyState, IconButton, TextLink } from '#/components/ui';
import { plural } from '#/lib/plural';

import { type StudioDraft, useStudio } from './studio';
import { WindowPatches } from './WindowPatches';
import { type StudioWindow, templateName } from './windows';

/** One change of the theme: what it is, whether it is saved, and how to take it back. */
interface Change {
    id: string;
    what: string;
    detail: string;
    unsaved: boolean;
    /** Drops the draft's change: the saved state again. */
    drop?: () => void;
    /** Takes the saved change away (on Save): Habbo's own, or the default, again. */
    revert?: () => void;
    /** Where it is changed instead of here: a skin's art, under Skins. */
    link?: string;
    /** Draws what it changes: a part of the window open, by itself. */
    draw?: () => void;
}

/** The window a template's patch is seen in: its own, or the first window the part is drawn inside. */
const windowOfTemplate = (index: TemplateIndex, windows: readonly StudioWindow[], template: string) => windows.find(window => window.id === template)?.id
    ?? index.parts?.[template]?.windows[0]
    ?? windows.find(window => window.parts.includes(template))?.id
    ?? null;

const opsCount = (ops: unknown) => (Array.isArray(ops) ? ops.length : 0);

/** What the canvas draws, whose changes head the tab with its patches in full. */
export interface ChangesFocus {
    /** The window open, whose changes are listed first. */
    window: string;
    /** What is drawn: the window, or a part of it drawn by itself; its patches are listed. */
    template: string;
    /** The theme's saved patches on `template`, and the one Save writes the draft's ops into. */
    own: readonly HotelPatch[];
    savedOn: HotelPatch | undefined;
    /** The draft's ops on `template`: none while it is not changed. */
    draftOps: readonly unknown[] | undefined;
    /** The parts drawn inside the window: a change to one is listed with the window's, and draws it at a press. */
    parts: readonly string[];
    onDraw: (part: string) => void;
}

/** A window's changes: each with its unsaved mark, what it is, and dropping or reverting it. */
const ChangeRows = ({ changes, canManage }: { changes: readonly Change[]; canManage: boolean }) => (
    <ul className="divide-y divide-line">
        {changes.map(change => (
            <li key={change.id} className="flex items-center gap-2 px-3 py-1.5 text-ui" data-change={change.id}>
                <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5">
                        <span className="truncate">{change.what}</span>
                        {change.unsaved && <Badge tone="amber">unsaved</Badge>}
                    </span>
                    <span className="truncate text-xs text-muted">{change.detail}</span>
                </span>
                {canManage && change.drop && <IconButton label="Drop the unsaved change" icon={<Undo2 />} small onClick={change.drop} />}
                {canManage && change.revert && <IconButton label="Revert: Habbo's own (or the default) again, on Save" icon={<RotateCcw />} small onClick={change.revert} />}
                {change.draw && <IconButton label="Draw it by itself, with its patches" icon={<CornerDownRight />} small onClick={change.draw} />}
                {change.link && <TextLink to={change.link}>Skins</TextLink>}
            </li>
        ))}
    </ul>
);

/**
 * The theme's changes (XenForo's "modified in this style", with a revert per change), the window open
 * first: its changes and those of the parts drawn inside it (each drawn by itself at a press), then
 * every patch on what is drawn as it stands - on or off, its ops, what players' clients report of it,
 * an element it names that is gone - with the other loaded plugins' patches there and what Save
 * writes. Then the rest by
 * window: saved patches and style values and the unsaved draft, each with a jump to its window and a
 * way back. Taking a saved change back is a change too: unsaved until Save, undone with Undo.
 */
export const ChangesTab = ({ index, windows, patches, draft, focus, onJump }: { index: TemplateIndex; windows: readonly StudioWindow[]; patches: readonly HotelPatch[]; draft: StudioDraft; focus?: ChangesFocus; onJump: (window: string) => void }) => {
    const studio = useStudio();
    const skins = useSkinMap().data;
    const groups = new Map<string, Change[]>();
    const add = (window: string | null, change: Change) => groups.set(window ?? '', [ ...(groups.get(window ?? '') ?? []), change ]);
    const templates = new Set([ ...patches.map(patch => patch.template), ...Object.keys(draft.patches) ]);
    const nameOf = (id: string) => windows.find(window => window.id === id)?.name ?? id;

    for (const template of templates) {
        const saved = patches.filter(patch => patch.template === template);
        const changed = draft.patches[template];
        // A part of the window open is listed with it (a part drawn in several windows is otherwise under the first).
        const inFocus = !!focus && ((template === focus.window) || focus.parts.includes(template));
        const window = inFocus ? focus.window : windowOfTemplate(index, windows, template);
        const part = window !== template;

        add(window, {
            id: `patch:${template}`,
            // A patch on a window this client no longer has belongs to no window: it is named by its id, and said to be gone.
            what: !window ? template : part ? `${template.split('/').pop()} (drawn inside)` : 'The window',
            detail: changed
                ? (changed.length ? `${plural(changed.length, 'change')}, unsaved` : 'Back to Habbo\'s own on Save')
                : `${plural(saved.reduce((sum, patch) => sum + opsCount(patch.ops), 0), 'change')}${saved.some(patch => patch.disabled) ? ', some off' : ''}${template in index.templates ? '' : ', on a window not in this client'}`,
            unsaved: changed !== undefined,
            drop: changed !== undefined ? () => studio.changeOps(template, undefined) : undefined,
            revert: saved.length && (changed === undefined || changed.length) ? () => studio.changeOps(template, []) : undefined,
            ...(inFocus && part ? { draw: () => focus.onDraw(template) } : {}),
        });
    }

    for (const style of studio.styles as readonly PluginStyle[]) {
        const inDraft = style.name in draft.styles;

        if (!style.changed && !inDraft) continue;

        const target = windowOfStyle(index, style) ?? null;
        // A skin's art is listed, and given back where it is replaced: under Skins.
        const art = isSkinArt(style);

        add(target && windows.some(window => window.id === target) ? target : null, {
            id: `style:${style.name}`,
            what: style.label ?? style.name,
            detail: art ? 'skin art: replaced, or given back, under Skins' : inDraft ? (draft.styles[style.name] === null ? `back to ${style.default ?? 'Habbo\'s own'} on Save` : `${draft.styles[style.name]}, unsaved`) : (style.value ?? ''),
            unsaved: inDraft,
            drop: inDraft ? () => studio.setStyle(style.name, undefined) : undefined,
            revert: !art && style.changed && draft.styles[style.name] !== null ? () => studio.setStyle(style.name, null) : undefined,
            ...(art ? { link: skinsLink(skinOfOverlay(skins, style.overlay!)) } : {}),
        });
    }

    for (const [ key, value ] of Object.entries(draft.texts)) add(null, { id: `text:${key}`, what: `Text ${key}`, detail: `${value}, unsaved`, unsaved: true, drop: () => studio.setText(key, undefined) });

    const order = [ ...groups.keys() ].filter(window => window !== focus?.window).sort((a, b) => (a === '') ? 1 : (b === '') ? -1 : nameOf(a).localeCompare(nameOf(b)));
    const drawnPart = focus && (focus.template !== focus.window) ? templateName(index, windows, focus.template) : null;

    return (
        <div className="flex flex-col">
            {focus && (
                <section aria-label="This window" className="border-b border-line">
                    <div className="sticky top-0 z-10 flex items-baseline gap-1.5 bg-surface px-3 py-1.5">
                        <h3 className="shrink-0 text-xs font-semibold">This window</h3>
                        <span className="truncate text-xs text-muted" title={focus.template}>{drawnPart ? `${nameOf(focus.window)} · ${drawnPart}` : nameOf(focus.window)}</span>
                    </div>
                    {(groups.get(focus.window) ?? []).length > 0 && <ChangeRows changes={groups.get(focus.window)!} canManage={studio.canManage} />}
                    {focus.draftOps && (
                        <p className="mx-3 mt-2 rounded-md bg-accent-soft px-2 py-1.5 text-[11.5px] text-accent" data-testid="patches-unsaved">
                            {focus.draftOps.length
                                ? `Unsaved: Save writes ${plural(focus.draftOps.length, 'op')} into ${focus.savedOn ? `"${focus.savedOn.name || 'Unnamed patch'}"` : 'a new patch'}.`
                                : 'Unsaved: Save takes the theme\'s patches on it away.'}
                        </p>
                    )}
                    <h4 className="px-3 pt-3 text-[11px] font-semibold text-muted">{drawnPart ? `The patches on ${drawnPart}` : 'Its patches'}</h4>
                    <WindowPatches id={focus.template} theme={studio.theme} own={focus.own} />
                    <p className="p-3 text-xs text-muted">
                        {'Turn a patch off, remove it or edit its ops on '}
                        <TextLink inline to={`/appearance/themes#${encodeURIComponent(studio.theme)}`}>Themes</TextLink>
                        .
                    </p>
                </section>
            )}
            {focus && order.length > 0 && <h3 className="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">Everything else the theme changes</h3>}
            {!focus && !order.length && <EmptyState>This theme changes nothing yet: pick a window and click what to change.</EmptyState>}
            {order.map(window => (
                <section key={window} aria-label={window ? nameOf(window) : 'Theme settings and texts'} className="border-b border-line">
                    <div className="sticky top-0 z-10 flex items-center gap-1 bg-surface px-3 py-1.5">
                        <h3 className="truncate text-xs font-medium text-muted">{window ? nameOf(window) : 'Theme settings and texts'}</h3>
                        {window && <IconButton label={`Show ${nameOf(window)}`} icon={<CornerDownRight />} small className="ml-auto" onClick={() => onJump(window)} />}
                    </div>
                    <ChangeRows changes={groups.get(window)!} canManage={studio.canManage} />
                </section>
            ))}
        </div>
    );
};
