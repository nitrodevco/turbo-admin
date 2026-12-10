import { Check, ClipboardPaste, Copy, CopyPlus, Eye, EyeOff, Trash2, X } from 'lucide-react';

import { cx } from '#/lib/cx';

import { elementsAt } from './boxes';
import type { BoxedElement } from './EditorOverlay';
import { kindColour } from './kinds';
import { type Picked, samePick } from './picked';
import { FloatingMenu, MenuItem, MenuRule } from './Popover';
import type { WindowEditor } from './useWindowEditor';

/** One of the elements under the pointer: its kind's colour, what it is and its name; ticked when it is the one picked. */
const UnderItem = ({ element, picked, onHover, onClick }: { element: BoxedElement; picked: boolean; onHover: (picked: Picked | null) => void; onClick: () => void }) => (
    <button
        type="button"
        role="menuitemradio"
        aria-checked={picked}
        onClick={onClick}
        onPointerEnter={() => onHover({ template: element.template, key: element.key })}
        onPointerLeave={() => onHover(null)}
        className={cx('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-subtle', picked && 'font-medium')}
    >
        <span className="grid size-4 shrink-0 place-items-center"><span className="size-2 rounded-[2px]" style={{ background: kindColour(element.tag) }} /></span>
        <span className="shrink-0">{element.key === '' ? 'the window' : element.tag}</span>
        <span className="min-w-0 flex-1 truncate text-[11.5px] font-normal text-muted">{element.key === '' ? '' : (element.name ?? element.key)}</span>
        {picked && <Check className="size-3.5 shrink-0 text-accent" />}
    </button>
);

/**
 * The canvas's right-click menu, as nitro-studio's template editor has one: what is done to the
 * picked elements (the one right-clicked, or those picked already when it is among them), with
 * their keys - duplicate, copy, paste, show or hide it, delete, let go - and, where more than one
 * element is drawn under the pointer (`under`, in the overlay's pixels), each of them from the
 * innermost out to the window, to pick the one meant: the container behind what fills it. Pointing
 * at one outlines it on the canvas. It reads the pick as it stands, so a right-click on another
 * element fills in once the client has said what is there.
 */
export const CanvasMenu = ({ at, under, editor, canEdit, onHover, onClose }: { at: { x: number; y: number }; under: { x: number; y: number }; editor: WindowEditor; canEdit: boolean; onHover: (picked: Picked | null) => void; onClose: () => void }) => {
    const count = editor.selected.filter(each => each.key !== '').length;
    const primary = editor.primary;
    const stack = elementsAt(editor.elements, under.x, under.y);
    const run = (action: () => void) => () => {
        onClose();
        action();
    };

    return (
        <FloatingMenu place={{ top: at.y, left: at.x }} onClose={onClose} className="w-60 p-1.5">
            <div role="menu" aria-label="The picked elements">
                {stack.length > 1 && (
                    <>
                        <div role="group" aria-label="Pick under the pointer">
                            <p className="px-2 pt-1 pb-0.5 text-[10.5px] font-semibold tracking-wide text-muted uppercase">Pick under the pointer</p>
                            {stack.map(element => (
                                <UnderItem
                                    key={`${element.template}|${element.key}`}
                                    element={element}
                                    picked={editor.selected.length === 1 && samePick(editor.selected[0], element)}
                                    onHover={onHover}
                                    onClick={run(() => editor.pick({ template: element.template, key: element.key }, false))}
                                />
                            ))}
                        </div>
                        <MenuRule />
                    </>
                )}
                <MenuItem icon={<CopyPlus />} label="Duplicate" hint="Ctrl D" disabled={!canEdit || !count} onClick={run(editor.duplicate)} />
                <MenuItem icon={<Copy />} label="Copy" hint="Ctrl C" disabled={!count} onClick={run(editor.copy)} />
                <MenuItem icon={<ClipboardPaste />} label="Paste" hint="Ctrl V" disabled={!canEdit || !editor.canPaste} onClick={run(editor.paste)} />
                {primary && primary.node.parent && (
                    <>
                        <MenuRule />
                        <MenuItem
                            icon={primary.node.hidden ? <Eye /> : <EyeOff />}
                            label={primary.node.hidden ? 'Show it' : 'Hide it'}
                            disabled={!canEdit}
                            onClick={run(() => editor.hide(primary.tree, primary.node, !primary.node.hidden))}
                        />
                    </>
                )}
                <MenuRule />
                <MenuItem icon={<Trash2 />} label="Delete" hint="Del" danger disabled={!canEdit || !count} onClick={run(editor.remove)} />
                <MenuItem icon={<X />} label="Pick nothing" hint="Esc" onClick={run(editor.clear)} />
            </div>
        </FloatingMenu>
    );
};
