import { ChevronDown, Eye, Grid3x3, History, Keyboard, Magnet, Minus, MoreHorizontal, PenTool, Plus, Redo2, Save, SquareDashed, Tag, Type, Undo2 } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';

import { Button, Select } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import type { DesignState } from '#/preview/DesignPreview';

import { AreaBadge } from '../AreaBadge';
import type { DraftHistory } from '../studio';
import { PALETTE_MIME } from './EditorOverlay';
import { kindColour } from './kinds';
import { MenuItem, MenuRule, MenuToggle, Popover } from './Popover';
import { PALETTE, type WindowEditor } from './useWindowEditor';
import { ZOOM_STEPS, zoomStep } from './zoom';

const GRIDS = [ 0, 2, 5, 8, 10, 16, 20 ];

export interface EditorView {
    rects: boolean;
    names: boolean;
    tags: boolean;
    snapToOthers: boolean;
}

/** The keys the editor answers to, for the keyboard menu. */
const KEYS: [ string, string ][] = [
    [ 'Click', 'Pick what is there' ],
    [ 'Shift click', 'Add it to the picked ones' ],
    [ 'Drag empty space', 'Pick what the box holds' ],
    [ 'Arrows', 'Move 1 px (Shift: 10)' ],
    [ 'Del', 'Delete' ],
    [ 'Ctrl D', 'Duplicate' ],
    [ 'Ctrl C / Ctrl V', 'Copy and paste' ],
    [ 'Ctrl Z / Ctrl Y', 'Undo and redo' ],
    [ 'Ctrl S', 'Save' ],
    [ 'Ctrl wheel', 'Zoom' ],
    [ 'Shift 1 / Shift 0', 'Fit, 100%' ],
    [ 'Esc', 'Pick nothing' ],
];

const ToolButton = ({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: (event: MouseEvent<HTMLButtonElement>) => void; children: ReactNode }) => (
    <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onClick={onClick}
        className={cx('grid size-8 shrink-0 place-items-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4', active ? 'bg-subtle text-ink' : 'text-muted hover:bg-subtle hover:text-ink')}
    >
        {children}
    </button>
);

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-line" />;

export const Kbd = ({ children }: { children: string }) => <kbd className="rounded border border-line bg-subtle px-1 font-sans text-[10px] whitespace-nowrap text-ink">{children}</kbd>;

interface EditorToolbarProps {
    /** What players call the window shown, its area and its id. */
    name: string;
    area: string | undefined;
    window: string;
    unsaved: number;
    /** Habbo's own drawn, not the theme's changes: nothing to edit. */
    base: boolean;
    onBase: (base: boolean) => void;
    editor: WindowEditor;
    view: EditorView;
    onView: (view: EditorView) => void;
    canEdit: boolean;
    history: Pick<DraftHistory, 'undo' | 'redo' | 'canUndo' | 'canRedo'>;
    /** The zoom drawn, and the one chosen ("fit" or a number). */
    zoom: number;
    zoomChoice: string;
    onZoom: (choice: string) => void;
    states: readonly DesignState[];
    state: string | undefined;
    onState: (state: string) => void;
    saving: boolean;
    onSave: () => void;
    /** The "…" menu's choices: the window's own (a theme's window duplicated or deleted), the theme's. */
    more: (close: () => void) => ReactNode;
}

/**
 * The studio's bar over the canvas, as nitro-studio's template editor has it: what is open (and that
 * it has unsaved changes), editing or Habbo's own, the elements to add (dragged onto the window),
 * undo and redo; then the state the window is drawn in, the keys, how the canvas is drawn (the
 * debug drawing, snapping, the grid), the zoom, the rest under "…", and Save.
 */
export const EditorToolbar = ({ name, area, window, unsaved, base, onBase, editor, view, onView, canEdit, history, zoom, zoomChoice, onZoom, states, state, onState, saving, onSave, more }: EditorToolbarProps) => (
    <div role="toolbar" aria-label="Window editor" className="@container no-scrollbar flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-surface px-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 pr-2 @max-lg:hidden">
            {area && <AreaBadge area={area} window={window} />}
            <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <h2 className="truncate">{name}</h2>
                    {unsaved > 0 && <span className="shrink-0 rounded-full bg-accent-soft px-1.5 text-[10px] font-semibold text-accent" title={plural(unsaved, 'unsaved change')}>{`Unsaved ${unsaved}`}</span>}
                </div>
                <div className="truncate text-[10.5px] text-muted">{area ? `${area} · ${window}` : window}</div>
            </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
            <div role="radiogroup" aria-label="Show" className="flex h-8 items-center rounded-lg bg-subtle p-0.5">
                {([ [ false, 'Edit', <PenTool key="e" />, 'Edit: the theme\'s changes drawn, unsaved ones too; click, drag and resize the window\'s parts' ], [ true, 'Habbo\'s own', <History key="h" />, 'Habbo\'s own: the window as Habbo draws it, no patch and no frame override' ] ] as const).map(([ value, label, icon, title ]) => (
                    <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={base === value}
                        title={title}
                        onClick={() => onBase(value)}
                        className={cx('flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium whitespace-nowrap transition [&_svg]:size-3.5', base === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}
                    >
                        {icon}
                        <span className="@max-3xl:sr-only">{label}</span>
                    </button>
                ))}
            </div>
            {canEdit && (
                <Popover
                    className="w-72 p-2"
                    trigger={(open, toggle) => (
                        <button
                            type="button"
                            title="Add an element"
                            aria-label="Add an element"
                            aria-expanded={open}
                            disabled={base}
                            onClick={toggle}
                            className={cx('flex h-8 items-center gap-0.5 rounded-md px-1.5 transition-colors disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4', open ? 'bg-subtle text-ink' : 'text-muted hover:bg-subtle hover:text-ink')}
                        >
                            <Plus />
                            <ChevronDown className="size-3!" />
                        </button>
                    )}
                >
                    {close => (
                        <div role="toolbar" aria-label="Add">
                            <p className="px-1 pb-1.5 text-[11px] text-muted">
                                <span className="font-semibold text-ink">Drag one onto the window</span>
                                {' - into the box it is dropped on.'}
                            </p>
                            <div className="grid grid-cols-3 gap-1">
                                {PALETTE.map(entry => (
                                    <span
                                        key={entry.kind}
                                        role="button"
                                        tabIndex={0}
                                        draggable
                                        data-palette={entry.kind}
                                        title={entry.hint}
                                        onDragStart={(event) => {
                                            event.dataTransfer.setData(PALETTE_MIME, entry.kind);
                                            event.dataTransfer.effectAllowed = 'copy';
                                        }}
                                        onDragEnd={close}
                                        className="flex cursor-grab flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] hover:bg-subtle active:cursor-grabbing"
                                    >
                                        <span className="grid size-6 place-items-center rounded-md text-[10px] font-bold text-white" style={{ background: kindColour(String(entry.add.tag)) }}>{entry.label.slice(0, 1)}</span>
                                        {entry.label}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </Popover>
            )}
            <Divider />
            <ToolButton label="Undo (Ctrl+Z)" disabled={!history.canUndo} onClick={() => history.undo()}><Undo2 /></ToolButton>
            <ToolButton label="Redo (Ctrl+Y)" disabled={!history.canRedo} onClick={() => history.redo()}><Redo2 /></ToolButton>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1">
            {states.length > 0 && (
                <Select aria-label="State" title="What the window shows: the state it is drawn in" small value={state ?? states[0]!.id} className="w-auto max-w-36" onChange={event => onState(event.target.value)}>
                    {states.map(each => <option key={each.id} value={each.id}>{each.name}</option>)}
                </Select>
            )}
            <span className="@max-4xl:hidden">
                <Popover
                    align="right"
                    className="w-72 p-2"
                    trigger={(open, toggle) => <ToolButton label="Keyboard shortcuts" active={open} onClick={toggle}><Keyboard /></ToolButton>}
                >
                    {() => (
                        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 p-1 text-[12px]">
                            {KEYS.map(([ keys, what ]) => (
                                <div key={keys} className="contents">
                                    <dt className="flex justify-end gap-1">{keys.split(' / ').map(each => <Kbd key={each}>{each}</Kbd>)}</dt>
                                    <dd className="text-muted">{what}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </Popover>
            </span>
            <Popover
                align="right"
                className="w-64 p-1.5"
                trigger={(open, toggle) => <ToolButton label="View options" active={open} onClick={toggle}><Eye /></ToolButton>}
            >
                {() => (
                    <div role="menu" aria-label="View options">
                        <MenuToggle icon={<Magnet />} label="Snap to the other elements" hint="Edges and centres, a guide drawn" checked={view.snapToOthers} onChange={on => onView({ ...view, snapToOthers: on })} />
                        <label className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[12.5px]" title="Moves and resizes land on this grid">
                            <Grid3x3 className="size-4 text-muted" />
                            <span className="flex-1">Grid</span>
                            <Select aria-label="Grid" value={String(editor.grid)} small className="w-auto" onChange={event => editor.setGrid(Number(event.target.value))}>
                                {GRIDS.map(grid => <option key={grid} value={grid}>{grid ? `${grid} px` : 'None'}</option>)}
                            </Select>
                        </label>
                        <MenuRule />
                        <p className="px-2 pt-1 pb-0.5 text-[11px] font-semibold text-muted">Draw over it</p>
                        <MenuToggle icon={<SquareDashed />} label="Every element's box" checked={view.rects} onChange={on => onView({ ...view, rects: on })} />
                        <MenuToggle icon={<Type />} label="Names" checked={view.names} onChange={on => onView({ ...view, names: on })} />
                        <MenuToggle icon={<Tag />} label="Types and tags" checked={view.tags} onChange={on => onView({ ...view, tags: on })} />
                    </div>
                )}
            </Popover>
            <Popover
                align="right"
                className="w-48 p-1.5"
                trigger={(open, toggle) => (
                    <button
                        type="button"
                        title="Zoom"
                        aria-label={`Zoom: ${Math.round(zoom * 100)}%`}
                        aria-expanded={open}
                        onClick={toggle}
                        className={cx('flex h-8 w-16 shrink-0 items-center justify-center gap-0.5 rounded-md text-[12px] font-medium tabular-nums transition-colors', open ? 'bg-subtle' : 'hover:bg-subtle')}
                    >
                        {`${Math.round(zoom * 100)}%`}
                        <ChevronDown className="size-3 text-muted" />
                    </button>
                )}
            >
                {close => (
                    <div role="menu" aria-label="Zoom">
                        <MenuItem icon={<Plus />} label="Zoom in" hint="Ctrl wheel" onClick={() => onZoom(String(zoomStep(zoom, 1) ?? zoom))} />
                        <MenuItem icon={<Minus />} label="Zoom out" onClick={() => onZoom(String(zoomStep(zoom, -1) ?? zoom))} />
                        <MenuItem
                            icon={<span className="text-[9px] font-bold">FIT</span>}
                            label="Fit"
                            hint="Shift 1"
                            onClick={() => {
                                onZoom('fit');
                                close();
                            }}
                        />
                        <MenuRule />
                        {ZOOM_STEPS.map(step => (
                            <MenuItem
                                key={step}
                                icon={zoomChoice === String(step) ? <span className="size-1.5 rounded-full bg-accent" /> : null}
                                label={`${step * 100}%`}
                                hint={step === 1 ? 'Shift 0' : undefined}
                                onClick={() => {
                                    onZoom(String(step));
                                    close();
                                }}
                            />
                        ))}
                    </div>
                )}
            </Popover>
            <Divider />
            <Popover
                align="right"
                className="w-60 p-1.5"
                trigger={(open, toggle) => <ToolButton label="More" active={open} onClick={toggle}><MoreHorizontal /></ToolButton>}
            >
                {close => <div role="menu" aria-label="More">{more(close)}</div>}
            </Popover>
            {canEdit && (
                <Button small icon={<Save />} className="ml-1 shrink-0" disabled={!unsaved || saving} title="Save (Ctrl+S)" onClick={onSave}>
                    {saving ? 'Saving…' : 'Save'}
                </Button>
            )}
        </div>
    </div>
);
