import { ClipboardPaste, Copy, CopyPlus, CornerLeftUp, Eye, EyeOff, Trash2, X } from 'lucide-react';

import { FloatingMenu, MenuItem, MenuRule } from './Popover';
import { keyOf } from './tree';
import type { WindowEditor } from './useWindowEditor';

/**
 * The canvas's right-click menu, as nitro-studio's template editor has one: what is done to the
 * picked elements (the one right-clicked, or those picked already when it is among them), with
 * their keys - duplicate, copy, paste, show or hide it, pick the one it is in, delete, let go. It
 * reads the pick as it stands, so a right-click on another element fills in once the client has
 * said what is there.
 */
export const CanvasMenu = ({ at, editor, canEdit, onClose }: { at: { x: number; y: number }; editor: WindowEditor; canEdit: boolean; onClose: () => void }) => {
    const count = editor.selected.filter(each => each.key !== '').length;
    const primary = editor.primary;
    const parent = primary?.node.parent ? keyOf(primary.tree.roots, primary.node.parent) : undefined;
    const run = (action: () => void) => () => {
        onClose();
        action();
    };

    return (
        <FloatingMenu place={{ top: at.y, left: at.x }} onClose={onClose} className="w-60 p-1.5">
            <div role="menu" aria-label="The picked elements">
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
                        {parent !== undefined && <MenuItem icon={<CornerLeftUp />} label="Pick the one it is in" onClick={run(() => editor.pick({ template: primary.tree.template, key: parent }, false))} />}
                    </>
                )}
                <MenuRule />
                <MenuItem icon={<Trash2 />} label="Delete" hint="Del" danger disabled={!canEdit || !count} onClick={run(editor.remove)} />
                <MenuItem icon={<X />} label="Pick nothing" hint="Esc" onClick={run(editor.clear)} />
            </div>
        </FloatingMenu>
    );
};
