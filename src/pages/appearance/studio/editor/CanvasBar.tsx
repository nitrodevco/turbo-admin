import { ClipboardPaste, Copy, CopyPlus, History, Trash2, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { cx } from '#/lib/cx';

import { Kbd } from './EditorToolbar';
import type { WindowEditor } from './useWindowEditor';

const BarButton = ({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) => (
    <button
        type="button"
        title={label}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={cx('grid size-7 place-items-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5', danger ? 'text-bad hover:bg-bad-soft' : 'text-ink hover:bg-subtle')}
    >
        {children}
    </button>
);

const PILL = 'pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center rounded-full border border-line bg-surface/95 shadow-pop backdrop-blur';

/**
 * What floats at the canvas's foot, as in nitro-studio's template editor: with elements picked, what
 * is most often done to them (duplicate, copy, paste, delete, let go), so none of it needs a key to
 * be found; with none, the keys worth knowing (`CanvasHints`); showing Habbo's own, that there is nothing to edit.
 */
export const CanvasBar = ({ editor, canEdit, base }: { editor: WindowEditor; canEdit: boolean; base: boolean }) => {
    const count = editor.selected.filter(each => each.key !== '').length;

    if (base) {
        return (
            <div className={cx(PILL, 'pointer-events-none gap-1.5 px-3 py-1.5 text-[11px] whitespace-nowrap text-muted max-lg:hidden')}>
                <History className="size-3 shrink-0" />
                Habbo&apos;s own: no patch, no frame override. Edit to change it.
            </div>
        );
    }

    if (count && canEdit) {
        return (
            <div role="toolbar" aria-label="The picked elements" className={cx(PILL, 'gap-0.5 p-1 animate-rise')}>
                <span className="px-2 text-[12px] font-medium tabular-nums" aria-live="polite">{`${count} picked`}</span>
                <BarButton label="Duplicate (Ctrl+D)" onClick={editor.duplicate}><CopyPlus /></BarButton>
                <BarButton label="Copy (Ctrl+C)" onClick={editor.copy}><Copy /></BarButton>
                <BarButton label="Paste (Ctrl+V)" disabled={!editor.canPaste} onClick={editor.paste}><ClipboardPaste /></BarButton>
                <span className="mx-0.5 h-4 w-px bg-line" />
                <BarButton label="Delete (Del)" danger onClick={editor.remove}><Trash2 /></BarButton>
                <BarButton label="Pick nothing (Esc)" onClick={editor.clear}><X /></BarButton>
            </div>
        );
    }

    return <CanvasHints hints={WINDOW_HINTS} />;
};

/** The keys worth knowing on a window's canvas. */
const WINDOW_HINTS: [ string, string ][] = [ [ 'Click', 'pick' ], [ 'Shift', 'add' ], [ 'Drag', 'box-pick' ], [ 'Space drag', 'move' ], [ 'Ctrl wheel', 'zoom' ], [ 'Shift 1', 'fit' ] ];

/** The keys worth knowing, floating at the canvas's foot: each key, and what it does. */
export const CanvasHints = ({ hints }: { hints: readonly [ string, string ][] }) => (
    <div className={cx(PILL, 'pointer-events-none gap-3 px-3 py-1.5 text-[11px] whitespace-nowrap text-muted max-lg:hidden')}>
        {hints.map(([ key, does ]) => (
            <span key={key}>
                <Kbd>{key}</Kbd>
                {` ${does}`}
            </span>
        ))}
    </div>
);
