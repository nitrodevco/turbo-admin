import { ChevronDown, ChevronRight } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

import { cx } from '#/lib/cx';

/**
 * The inspector's parts, dense as a design tool's (nitro-studio's template editor's): a section folded
 * open or shut by its title, a number typed or scrubbed (its letter dragged across), and a switch.
 */

/** A section of the inspector, folded open or shut by its title; `actions` beside the title while it is open. */
export const Section = ({ title, children, actions, count, defaultOpen = true }: { title: string; children: ReactNode; actions?: ReactNode; count?: number; defaultOpen?: boolean }) => {
    const [ open, setOpen ] = useState(defaultOpen);
    const body = useId();

    return (
        <section aria-label={title} className="border-b border-line">
            <div className="flex h-9 items-center gap-1 pr-2 pl-3">
                <button type="button" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-1 text-left text-[11px] font-semibold text-ink">
                    {open ? <ChevronDown className="size-3 shrink-0 text-muted" /> : <ChevronRight className="size-3 shrink-0 text-muted" />}
                    <span className="truncate">{title}</span>
                    {count !== undefined && count > 0 && <span className="font-normal text-muted tabular-nums">{count}</span>}
                </button>
                {open && actions}
            </div>
            {open && <div id={body} className="flex flex-col gap-2.5 px-3 pb-3 text-ui">{children}</div>}
        </section>
    );
};

/**
 * A number a patch sets, typed or scrubbed: its letter dragged across changes it (Shift by tens), and
 * the arrow keys step it. With none set it shows the element's own, greyed; set, it is in the accent;
 * emptied, the element's own comes back.
 */
export const NumField = ({ label, title, value, own, disabled, onChange }: { label: string; title: string; value: unknown; own: number | undefined; disabled?: boolean; onChange: (value: number | undefined) => void }) => {
    const set = typeof value === 'number' ? value : undefined;
    const from = set ?? own;

    return (
        <label title={title} className={cx('flex h-7 min-w-0 items-center rounded-md border border-transparent bg-subtle transition-colors focus-within:border-accent focus-within:bg-surface hover:border-line', disabled && 'opacity-50')}>
            <span
                aria-hidden
                className={cx('grid h-full w-6 shrink-0 place-items-center text-[10px] font-medium text-muted select-none', !disabled && from !== undefined && 'cursor-ew-resize')}
                onPointerDown={(event) => {
                    if (disabled || from === undefined) return;

                    event.preventDefault();

                    const start = event.clientX;
                    const move = (pointer: PointerEvent) => onChange(from + (Math.round((pointer.clientX - start) / 2) * (pointer.shiftKey ? 10 : 1)));
                    const up = () => {
                        window.removeEventListener('pointermove', move);
                        window.removeEventListener('pointerup', up);
                    };

                    window.addEventListener('pointermove', move);
                    window.addEventListener('pointerup', up);
                }}
            >
                {label}
            </span>
            <input
                type="number"
                aria-label={title}
                disabled={disabled}
                value={set ?? ''}
                placeholder={own === undefined ? '' : String(own)}
                onChange={event => onChange(event.target.value === '' ? undefined : Number(event.target.value))}
                onKeyDown={(event) => {
                    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && from !== undefined && set === undefined) {
                        event.preventDefault();
                        onChange(from + ((event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1)));
                    }
                }}
                className={cx('h-full w-full min-w-0 bg-transparent pr-2 text-[12px] tabular-nums outline-none placeholder:text-muted [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', set !== undefined ? 'font-medium text-accent' : 'text-ink')}
            />
        </label>
    );
};

/** An on/off, a small switch at the end of its words: a flag of the element. */
export const Toggle = ({ label, hint, checked, disabled, onChange }: { label: ReactNode; hint?: ReactNode; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) => (
    <label className={cx('flex min-w-0 items-center gap-3 rounded-md py-0.5 text-[12px]', disabled ? 'opacity-50' : 'cursor-pointer')}>
        <span className="min-w-0 flex-1">
            <span className="block">{label}</span>
            {hint && <span className="block text-[10.5px] leading-snug text-muted">{hint}</span>}
        </span>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cx('relative h-4 w-7 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent', checked ? 'bg-accent-solid' : 'bg-line-strong')}
        >
            <span className={cx('absolute top-0.5 size-3 rounded-full shadow transition-all', checked ? 'left-3.5 bg-on-accent' : 'left-0.5 bg-surface')} />
        </button>
    </label>
);
