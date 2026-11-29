import { type MouseEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cx } from '#/lib/cx';

/** Between the menu and its button, and the least between the menu and the window's edge. */
const GAP = 6;
const EDGE = 8;

/** Where a floating menu is drawn, in the window's pixels: its top, and its left or its right edge. */
export interface MenuPlace {
    top: number;
    left?: number;
    right?: number;
}

/**
 * A menu drawn on the page itself (a portal, `fixed`), so the editor's frame, which clips what spills
 * out of it, never cuts it off; kept inside the window. It closes (`onClose`) on a press anywhere but
 * in it or in `inside` (the button it opened from), on Escape (which nothing else takes then: the
 * studio's own Escape lets go of the picked elements), or the page scrolling or resizing.
 */
export const FloatingMenu = ({ place, onClose, inside, className, children }: { place: MenuPlace; onClose: () => void; inside?: RefObject<HTMLElement | null>; className?: string; children: ReactNode }) => {
    const menu = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);

    useEffect(() => {
        close.current = onClose;
    });

    // Past the window's right or bottom edge (a right-click near it): moved back in.
    useLayoutEffect(() => {
        const element = menu.current;

        if (!element) return;

        const box = element.getBoundingClientRect();

        if (box.right > window.innerWidth - EDGE) element.style.left = `${Math.max(EDGE, window.innerWidth - EDGE - box.width)}px`;
        if (box.bottom > window.innerHeight - EDGE) element.style.top = `${Math.max(EDGE, window.innerHeight - EDGE - box.height)}px`;
    }, [ place.top, place.left, place.right ]);

    useEffect(() => {
        const shut = () => close.current();
        const pressed = (event: PointerEvent) => {
            const target = event.target as Node;

            if (!inside?.current?.contains(target) && !menu.current?.contains(target)) shut();
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;

            event.preventDefault();
            event.stopPropagation();
            shut();
        };
        // A scroll inside the menu is its own; any other moves what it opened from.
        const scrolled = (event: Event) => {
            if (!menu.current?.contains(event.target as Node)) shut();
        };

        document.addEventListener('pointerdown', pressed);
        window.addEventListener('keydown', escape, true);
        window.addEventListener('resize', shut);
        document.addEventListener('scroll', scrolled, true);

        return () => {
            document.removeEventListener('pointerdown', pressed);
            window.removeEventListener('keydown', escape, true);
            window.removeEventListener('resize', shut);
            document.removeEventListener('scroll', scrolled, true);
        };
    }, [ inside ]);

    return createPortal(
        <div
            ref={menu}
            className={cx('fixed z-50 animate-rise overflow-y-auto rounded-xl border border-line bg-surface shadow-pop', className)}
            style={{ ...place, maxHeight: window.innerHeight - place.top - EDGE }}
            onContextMenu={event => event.preventDefault()}
        >
            {children}
        </div>,
        document.body,
    );
};

/**
 * A menu that opens under a button of the studio's bar (a `FloatingMenu`). It closes on a pick (the
 * `close` handed to `children`) and as a floating menu does.
 */
export const Popover = ({ trigger, children, align = 'left', className }: {
    trigger: (open: boolean, toggle: (event: MouseEvent<HTMLElement>) => void) => ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'left' | 'right';
    className?: string;
}) => {
    const root = useRef<HTMLSpanElement>(null);
    const [ anchor, setAnchor ] = useState<DOMRect | null>(null);
    const open = anchor !== null;
    const close = () => setAnchor(null);

    // The box it opens under, found from the press: the toggle is handed out while rendering, where no ref is read.
    const toggle = (event: MouseEvent<HTMLElement>) => setAnchor(open ? null : event.currentTarget.closest('[data-popover]')?.getBoundingClientRect() ?? null);

    return (
        <span ref={root} data-popover className="inline-flex shrink-0">
            {trigger(open, toggle)}
            {anchor && (
                <FloatingMenu
                    place={{ top: anchor.bottom + GAP, ...(align === 'right' ? { right: Math.max(EDGE, window.innerWidth - anchor.right) } : { left: Math.max(EDGE, anchor.left) }) }}
                    inside={root}
                    onClose={close}
                    className={className}
                >
                    {children(close)}
                </FloatingMenu>
            )}
        </span>
    );
};

/** A choice in a menu: its icon, its words, and its key or a note on the right. */
export const MenuItem = ({ icon, label, hint, onClick, danger, disabled }: { icon: ReactNode; label: string; hint?: string; onClick: () => void; danger?: boolean; disabled?: boolean }) => (
    <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={onClick}
        className={cx('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[12.5px] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4', danger ? 'text-bad hover:bg-bad-soft' : 'hover:bg-subtle')}
    >
        <span className={cx('grid size-4 shrink-0 place-items-center', !danger && 'text-muted')}>{icon}</span>
        <span className="flex-1">{label}</span>
        {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </button>
);

/** A line between a menu's groups of choices. */
export const MenuRule = () => <div className="my-1 h-px bg-line" />;

/** An on/off of a menu, with a note under its words: a view option. */
export const MenuToggle = ({ icon, label, hint, checked, onChange, disabled }: { icon: ReactNode; label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) => (
    <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-subtle disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4"
    >
        <span className="text-muted">{icon}</span>
        <span className="min-w-0 flex-1">
            <span className="block">{label}</span>
            {hint && <span className="block text-[10.5px] text-muted">{hint}</span>}
        </span>
        <span className={cx('relative h-4 w-7 shrink-0 rounded-full transition-colors', checked ? 'bg-accent-solid' : 'bg-line')}>
            <span className={cx('absolute top-0.5 size-3 rounded-full shadow transition-all', checked ? 'left-3.5 bg-on-accent' : 'left-0.5 bg-surface')} />
        </span>
    </button>
);
