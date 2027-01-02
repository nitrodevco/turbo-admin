import { Check, CheckCircle2, Copy, TriangleAlert, X, XCircle } from 'lucide-react';
import { type ButtonHTMLAttributes, type FormEventHandler, type InputHTMLAttributes, type ReactNode, type Ref, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { useClientAssets } from '#/api/assets';
import { NotificationsBell } from '#/layout/NotificationsBell';
import { copyText } from '#/lib/clipboard';
import { cx } from '#/lib/cx';
import { useFillHeight } from '#/lib/fillHeight';
import type { SortDir, Sorting } from '#/lib/sort';
import { formatDateTime, fromNow } from '#/lib/time';
import { avatarUrl } from '#/preview/avatar';

import { BackArrow } from './BackArrow';
import { HeaderActions } from './HeaderActions';
import { SortButton } from './SortHeader';
import { Count, type TabItem, Tabs } from './Tabs';

/**
 * The width every page's content keeps to, header and body alike; `wide`, the whole width beside
 * the sidebar, for a tool laid out in columns (the theme studio).
 */
const pageWidth = (wide: boolean | undefined) => (wide ? 'w-full' : 'mx-auto w-full max-w-[1280px]');

interface PageHeaderProps {
    title: string;
    /** A line under the title: what the page shows right now, or what it is for. */
    description?: ReactNode;
    /** Where the arrow before the title goes, for a page under another (a room, under Rooms). */
    back?: { to: string; label: string };
    /** The page's tabs, along the header's bottom edge. */
    tabs?: { items: TabItem[]; value: string; onChange?: (value: string) => void };
    /** Buttons and badges beside the title. */
    children?: ReactNode;
    /** The whole width, as the page's `PageBody wide` under it. */
    wide?: boolean;
    /** What the page is about, in the tile before the title in its navigation entry's icon's place: a player's head. */
    icon?: ReactNode;
}

/**
 * The top of every page: the title, in the display setting, and a line under it; the page's actions
 * to the right (actions that do not fit go under "More"); and the page's tabs along its bottom
 * edge, on a rule across the page. It is one height on every page, and stays it as the page loads:
 * the line under the title keeps its place when a page has nothing there (or not yet), and from a
 * laptop up a page with no tabs has its own name where its tabs would be, marked as the chosen tab
 * is. On a phone it stays at the top as an app bar: the back arrow, the title, the actions and the
 * bell, the page scrolling under it (the places are in the tab bar along the bottom), and the tabs'
 * row only for a page that has tabs. From a laptop up it sits on the page and scrolls away with it,
 * and the search and the bell are in the sidebar.
 */
export const PageHeader = ({ title, description, back, tabs, children, wide, icon }: PageHeaderProps) => {
    return (
        <header className="sticky top-0 z-30 border-b border-line bg-chrome/95 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:static lg:z-auto lg:bg-transparent lg:pt-0 lg:backdrop-blur-none">
            <div className={cx(pageWidth(wide), 'flex h-14 items-center gap-x-2 px-3 sm:h-16 sm:gap-x-3 sm:px-6 lg:h-auto lg:px-8 lg:pt-5 lg:pb-2')}>
                <BackArrow back={back} />
                {icon && <span className="shrink-0 max-sm:hidden">{icon}</span>}
                <div data-title className={cx('min-w-0 flex-1', !back && 'max-lg:pl-1')}>
                    <h1 className="truncate font-display text-lg leading-6 sm:text-title sm:leading-7">{title}</h1>
                    <p
                        aria-hidden={description ? undefined : true}
                        title={typeof description === 'string' ? description : undefined}
                        className="h-4 truncate text-xs leading-4 text-muted sm:h-5 sm:text-sm sm:leading-5 lg:mt-0.5"
                    >
                        {description}
                    </p>
                </div>
                {children && <HeaderActions>{children}</HeaderActions>}
                <div className="lg:hidden">
                    <NotificationsBell />
                </div>
            </div>
            {/* The tabs' row: its tabs' line sits on the header's own bottom rule. */}
            <div className={cx(pageWidth(wide), 'flex h-10 items-end px-1 sm:px-3 lg:px-5', !tabs && 'max-lg:hidden')}>
                {/* Words only: the page's icon is in the menu beside it. */}
                {tabs
                    ? <Tabs value={tabs.value} tabs={tabs.items.map(tab => ({ ...tab, icon: undefined }))} onChange={tabs.onChange} rule={false} className="-mb-px min-w-0" />
                    : <HeaderPage title={title} />}
            </div>
        </header>
    );
};

/** A page with no tabs, where its tabs would be from a laptop up: its name, marked as the chosen tab is, so every header is one height. */
const HeaderPage = ({ title }: { title: string }) => (
    <span className="-mb-px flex shrink-0 items-center border-b-2 border-accent px-3 py-2.5 text-sm font-medium whitespace-nowrap text-ink">
        {title}
    </span>
);

/**
 * The page under its header, to the same width: its cards one under another, 16px apart (24px from
 * a laptop up), unless `className` lays them out otherwise (a grid of columns). `still` leaves out
 * its rising entrance, for a page with drag and drop: a transformed parent would move the drag
 * overlay. `wide` takes the whole width (`pageWidth`), with its header given `wide` too.
 *
 * A tool whose columns should reach the bottom of the window, scrolling inside themselves rather
 * than the page scrolling for them, gives the element that holds them `useFillHeight`
 * (`lib/fillHeight`): it stops at the window's bottom, less this body's own space below it.
 */
export const PageBody = ({ children, className, still, wide }: { children: ReactNode; className?: string; still?: boolean; wide?: boolean }) => (
    <div className={cx(pageWidth(wide), !still && 'animate-rise', 'px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8', className ?? 'flex flex-col gap-4 lg:gap-6')}>{children}</div>
);

interface PanelProps {
    title?: ReactNode;
    /** How many the card lists, in a pill beside its title, as a tab has it. */
    count?: number;
    /** A short line under the title. */
    description?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    ref?: Ref<HTMLElement>;
}

export const Panel = ({ title, count, description, actions, children, className, ref }: PanelProps) => (
    <section ref={ref} className={cx('card', className)}>
        {(title || actions) && (
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
                {/* Shrinks to 8rem, its description wrapping, before the actions drop below it. */}
                <div className="min-w-0 flex-[1_1_8rem]">
                    {title && (
                        <h2 className="text-sm font-semibold">
                            {title}
                            {count !== undefined && <Count count={count} className="ml-2" />}
                        </h2>
                    )}
                    {description && <div className="mt-0.5 text-xs text-muted">{description}</div>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </header>
        )}
        {children}
    </section>
);

/**
 * The form at a card's foot that adds to the list above it: a line of fields and the button that
 * adds (a secondary `Button`, as a card's own actions are), on a rule of its own, wrapping on a
 * phone. Its error, if any, goes under it, outside the form.
 */
export const AddRow = ({ onSubmit, children }: { onSubmit: FormEventHandler<HTMLFormElement>; children: ReactNode }) => (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">{children}</form>
);

/**
 * The list beside an editor: the rows to pick from, the editor to their right. From `from` up
 * (where the page's grid puts the two side by side) it sticks 16px under the window's top as the
 * page scrolls and reaches the window's bottom (`useFillHeight`), its list scrolling inside it: a
 * child with `min-h-0` and `overflow-y-auto`. Below `from` it sits over the editor, as tall as
 * its list lets it be.
 */
export const ListPanel = ({ from = 'lg', className, ...panel }: Omit<PanelProps, 'ref'> & { from?: 'lg' | 'xl' }) => {
    const fill = useFillHeight<HTMLElement>(from === 'xl' ? '(min-width: 80rem)' : '(min-width: 64rem)');

    return (
        <Panel
            {...panel}
            ref={fill}
            className={cx('flex flex-col overflow-clip', from === 'xl' ? 'xl:sticky xl:top-4 xl:max-h-(--fill-height)' : 'lg:sticky lg:top-4 lg:max-h-(--fill-height)', className)}
        />
    );
};

/**
 * The heading over a group of a list's rows (a category, a type): a strip across the card in
 * `Label`'s words, with how many rows it holds at its end (`count`) or a tag beside it. `sticky`
 * keeps it at the top of the list's scrolling box while its rows pass under it: only inside one (a
 * `ListPanel`'s list), or it would stick to the window instead.
 */
export const GroupHeading = ({ children, count, sticky }: { children: ReactNode; count?: number; sticky?: boolean }) => (
    <Label as="h3" className={cx('flex items-center gap-2 border-b border-line bg-subtle px-4 py-1.5', sticky && 'sticky top-0 z-10')}>
        {children}
        {count !== undefined && <span className="ml-auto tabular-nums">{count.toLocaleString()}</span>}
    </Label>
);

/** A label's look, for `Label` and for a list's or a table's column headers: 12px, medium, muted, in sentence case. */
export const LABEL_CLASS = 'text-xs font-medium text-muted';

/**
 * What a number or a group is, in a few muted words; or (`as="h3"`) the heading over a group of
 * fields, rows or tiles. Sentence case, in the text face, as `FieldLabel` over a field.
 */
export const Label = ({ as: Tag = 'span', children, className }: { as?: 'span' | 'div' | 'h3'; children: ReactNode; className?: string }) => (
    <Tag className={cx(LABEL_CLASS, className)}>{children}</Tag>
);

/**
 * A number worth a glance, in the display setting, with what it is above it. `meter` (0 to 1) draws how
 * full it is under it; `tone` colours a number that needs attention. `compact` for a row of
 * figures inside a tool (what a plan would make), smaller than a page's own. Its digits are the
 * face's own widths, not `tabular-nums`: a figure standing alone lines up with nothing, and at
 * display sizes a 1 in a tabular box stands apart from its number ("1 ,284").
 */
export const Stat = ({ label, value, detail, meter, tone, icon, compact }: { label: string; value: ReactNode; detail?: ReactNode; meter?: number; tone?: 'warn' | 'bad'; icon?: ReactNode; compact?: boolean }) => (
    <div className={cx('card', compact ? 'px-3 py-2.5' : 'p-4')}>
        <Label className="flex items-center gap-1 [&>svg]:size-3">{icon}{label}</Label>
        <div className={cx('font-display', compact ? 'mt-0.5 text-xl' : 'mt-1.5 text-2xl', tone === 'warn' && 'text-warn', tone === 'bad' && 'text-bad')}>{value}</div>
        {meter !== undefined && (
            <div className="mt-2.5 h-1 rounded-full bg-line" aria-hidden>
                <div className="h-1 rounded-full bg-accent-solid" style={{ width: `${Math.round(Math.min(1, Math.max(0, meter)) * 100)}%` }} />
            </div>
        )}
        {detail && <div className="mt-1.5 truncate text-xs text-muted">{detail}</div>}
    </div>
);

export type BadgeTone = 'neutral' | 'accent' | 'green' | 'amber' | 'red';

const BADGE_TONES: Record<BadgeTone, string> = {
    neutral: 'border-line text-muted',
    accent: 'border-accent/40 bg-accent-soft text-accent',
    green: 'border-good-line bg-good-soft text-good',
    amber: 'border-warn-line bg-warn-soft text-warn',
    red: 'border-bad-line bg-bad-soft text-bad',
};

/**
 * A tag: a role, a state, a short fact, in a word or two as written (most in lower case). As wide as
 * its words wherever it is put: as a cell of a `RowList`'s grid it starts at its column's edge
 * rather than filling the column.
 */
export const Badge = ({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) => (
    <span className={cx('inline-flex items-center gap-1.5 justify-self-start rounded-md border px-1.5 text-xs leading-5 font-medium whitespace-nowrap', BADGE_TONES[tone], className)}>
        {children}
    </span>
);

/** Whether something is live: a dot and a few words, green when it is. */
export const LiveBadge = ({ live, children }: { live: boolean; children: ReactNode }) => (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap', live ? 'border-good-line bg-good-soft text-good' : 'border-line text-muted')}>
        <span className={cx('size-1.5 rounded-full', live ? 'bg-good' : 'bg-muted')} />
        {children}
    </span>
);

const NOTICE_TONES = {
    bad: { box: 'border-bad-line bg-bad-soft [&>svg]:text-bad', icon: <XCircle /> },
    good: { box: 'border-good-line bg-good-soft [&>svg]:text-good', icon: <CheckCircle2 /> },
    warn: { box: 'border-warn-line bg-warn-soft [&>svg]:text-warn', icon: <TriangleAlert /> },
};

/**
 * A line in a tone across the page or a card: its icon in the tone, so the colour is never all
 * that says it, and the words in the ink, to be read.
 */
const Notice = ({ tone, role, children }: { tone: keyof typeof NOTICE_TONES; role?: 'alert' | 'status'; children: ReactNode }) => (
    <div role={role} className={cx('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm text-ink [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0', NOTICE_TONES[tone].box)}>
        {NOTICE_TONES[tone].icon}
        <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
    </div>
);

export const ErrorNotice = ({ error }: { error: unknown }) => (
    <Notice tone="bad" role="alert">{error instanceof Error ? error.message : 'Something went wrong.'}</Notice>
);

export const SuccessNotice = ({ children }: { children: ReactNode }) => <Notice tone="good" role="status">{children}</Notice>;

export const WarningNotice = ({ children }: { children: ReactNode }) => <Notice tone="warn">{children}</Notice>;

export const Loading = () => (
    <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-muted">
        <span className="inline-flex items-center gap-1" aria-hidden>
            {[ 0, 1, 2 ].map(index => (
                <span key={index} className="size-1.5 animate-bounce rounded-full bg-accent-solid" style={{ animationDelay: `${index * 0.15}s` }} />
            ))}
        </span>
        Loading
    </div>
);

/**
 * The look every text box and drop-down shares, apart from its size; and a button that opens a
 * picker in a field's place (`LogicSelect`, `ImageInput`), sized as the field it stands for.
 */
export const FIELD_LOOK = 'rounded-lg border border-line bg-canvas text-ink placeholder:text-muted transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/25 disabled:opacity-60 disabled:hover:border-line';

/**
 * A text box's or a drop-down's whole look. Every control (a button, a field, a segmented row) is
 * one height: 40px on a phone, a thumb's size, and 32px from a tablet up. Its size is chosen with
 * `small`, never with `className`: a second height or text size beside these is settled by the
 * stylesheet's order, not by which was given last. Text is 16px on a phone, where iOS zooms into
 * anything smaller (index.css).
 */
export const FIELD_CLASS = `h-10 px-2.5 text-base sm:h-8 sm:text-ui ${FIELD_LOOK}`;

/** A field in a dense row (a tool's own bar, a filter inside a list), as `Button small`: 28px from a tablet up. */
const SMALL_FIELD_CLASS = `h-10 px-2 text-base sm:h-7 sm:text-xs ${FIELD_LOOK}`;

/** A colour picker (`<input type="color">`), the height of the fields beside it, its swatch inset. */
export const COLOUR_FIELD_CLASS = 'h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-line bg-canvas p-1 transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-60 sm:h-8';

/** A ref, given, is the input's: React 19 passes it on as a prop. */
export const Input = ({ className, small, ...input }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement>; small?: boolean }) => (
    <input {...input} className={cx(small ? SMALL_FIELD_CLASS : FIELD_CLASS, className ?? 'w-full')} />
);

export const Select = ({ className, small, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { small?: boolean }) => (
    <select {...select} className={cx(small ? SMALL_FIELD_CLASS : FIELD_CLASS, className)} />
);

/**
 * A whole number typed in place, from `min` up (and `max` at most): what is typed stays as typed
 * until it is one in range, and is put back to the value on leaving. Centred, in the mono face;
 * `className` for its width only, 80px unless given; `wide`, one filling its cell in a form,
 * left-aligned like the fields beside it (`className` then adds to it, as an error's border).
 */
export const CountInput = ({ value, onChange, min, max, label, disabled, wide, className }: { value: number; onChange: (value: number) => void; min: number; max?: number; label: string; disabled?: boolean; wide?: boolean; className?: string }) => {
    const [ text, setText ] = useState(String(value));
    const [ was, setWas ] = useState(value);

    if (value !== was) {
        setWas(value);
        setText(String(value));
    }

    return (
        <Input
            type="number"
            inputMode="numeric"
            step={1}
            min={min}
            max={max}
            aria-label={label}
            disabled={disabled}
            value={text}
            onChange={(event) => {
                const typed = event.target.value;
                const number = Number(typed);

                setText(typed);

                if (typed.trim() !== '' && Number.isInteger(number) && number >= min && (max === undefined || number <= max)) onChange(number);
            }}
            onBlur={() => setText(String(value))}
            className={cx('font-mono', wide ? cx('w-full', className) : cx('text-center', className ?? 'w-20'))}
        />
    );
};

/** As tall as its rows; text as a field's. */
export const Textarea = ({ className, ...textarea }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
    <textarea {...textarea} className={cx(`px-2.5 py-2 text-base leading-relaxed sm:text-ui ${FIELD_LOOK}`, className ?? 'w-full')} />
);

/**
 * The words over a field or a group of them ("Status", "Always worn by"): a `<label>` given
 * `htmlFor`, else words a group names itself by (`id`, for its `aria-labelledby`).
 */
export const FieldLabel = ({ children, htmlFor, id }: { children: ReactNode; htmlFor?: string; id?: string }) => {
    const Tag = htmlFor ? 'label' : 'span';

    return <Tag htmlFor={htmlFor} id={id} className="text-xs font-medium text-muted">{children}</Tag>;
};

/**
 * A label over any control: a drop-down, a textarea, a row of them. `group` for a set of controls
 * that begins with a button (a picker with its Clear): a group named by the label, since a label
 * element hands every click on it to its first control, and that button would be pressed.
 */
export const Labeled = ({ label, hint, children, className, group }: { label: string; hint?: ReactNode; children: ReactNode; className?: string; group?: boolean }) => {
    const Tag = group ? 'div' : 'label';
    const labelId = useId();

    return (
        <Tag role={group ? 'group' : undefined} aria-labelledby={group ? labelId : undefined} className={cx('flex flex-col gap-1.5', className)}>
            <FieldLabel id={labelId}>{label}</FieldLabel>
            {children}
            {hint && <span className="text-xs text-muted">{hint}</span>}
        </Tag>
    );
};

/**
 * A checkbox's look, for one in a row of a list as for `Checkbox`: 20px on a phone, a thumb's
 * size, 16px from a tablet up, in the accent. Beside a line of text that starts at the top, it
 * takes `sm:mt-0.5` to sit on the line's middle.
 */
export const CHECK_CLASS = 'size-5 shrink-0 accent-accent-solid sm:size-4';

export const Checkbox = ({ label, checked, onChange, disabled, hint }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hint?: string }) => (
    <label className={cx('flex items-start gap-2 text-sm select-none', disabled && 'opacity-60')}>
        <input
            type="checkbox"
            className={`sm:mt-0.5 ${CHECK_CLASS}`}
            checked={checked}
            disabled={disabled}
            onChange={event => onChange(event.target.checked)}
        />
        <span>
            {label}
            {hint && <span className="block text-xs text-muted">{hint}</span>}
        </span>
    </label>
);

/** An on/off switch with its label beside it: a whole row a thumb can hit. */
export const Switch = ({ label, checked, onChange, disabled, hint, className }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hint?: ReactNode; className?: string }) => (
    <label className={cx('flex min-h-10 items-center justify-between gap-4 select-none', disabled ? 'opacity-60' : 'cursor-pointer', className)}>
        <span className="min-w-0">
            <span className="block text-sm">{label}</span>
            {hint && <span className="block text-xs text-muted">{hint}</span>}
        </span>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cx(
                'relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                checked ? 'bg-accent-solid' : 'bg-line',
            )}
        >
            <span className={cx('absolute top-1 size-4 rounded-full transition-all', checked ? 'left-5 bg-on-accent' : 'left-1 bg-muted')} />
        </button>
    </label>
);

/** Past this many options, a phone gets a drop-down in a `Segmented`'s place: a row of more runs off its screen. */
const SEGMENTS_ON_A_PHONE = 4;

/**
 * A choice of a few, all in sight: a row of buttons, the chosen one raised. Best with four options
 * or fewer: with more, a phone shows a drop-down of them instead (and a choice of many belongs in
 * one everywhere).
 */
export const Segmented = ({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) => (
    options.length > SEGMENTS_ON_A_PHONE
        ? (
                <>
                    <Select aria-label={label} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} className="sm:hidden">
                        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </Select>
                    <div className="max-sm:hidden"><SegmentRow label={label} value={value} onChange={onChange} options={options} disabled={disabled} /></div>
                </>
            )
        : <SegmentRow label={label} value={value} onChange={onChange} options={options} disabled={disabled} />
);

const SegmentRow = ({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) => (
    // Each option as wide as its words at least: the row grows past a narrow box rather than cutting them.
    <div role="radiogroup" aria-label={label} className="flex min-w-max gap-0.5 rounded-lg bg-canvas p-0.5">
        {options.map(option => (
            <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={option.value === value}
                disabled={disabled}
                onClick={() => onChange(option.value)}
                className={cx(
                    'h-9 flex-auto rounded-md px-2.5 text-ui font-medium whitespace-nowrap transition-colors sm:h-7',
                    option.value === value ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--color-line),var(--elevation-card)]' : 'text-muted hover:text-ink',
                )}
            >
                {option.label}
            </button>
        ))}
    </div>
);

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    hint?: string;
}

export const Field = ({ label, hint, id, ...input }: FieldProps) => {
    const fieldId = id ?? input.name;

    return (
        <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
            <Input id={fieldId} {...input} />
            {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
    );
};

/**
 * `danger` for the destructive action a page or a dialog is about; `danger-ghost` for one among
 * an editor's quiet actions (Delete, at the end of Save and Cancel), red words that fill red only
 * when pointed at. A `primary` that cannot be pressed yet loses its fill and reads as a disabled
 * `secondary`: a faded accent still looks like the thing to press.
 */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
    primary: 'border border-accent-edge bg-accent-solid font-semibold text-on-accent hover:bg-accent-solid-hover disabled:border-line disabled:bg-subtle disabled:text-ink',
    secondary: 'border border-line bg-subtle text-ink hover:border-line-strong',
    ghost: 'border border-transparent text-muted hover:border-line hover:bg-subtle hover:text-ink',
    danger: 'border border-bad-line bg-bad-soft text-bad hover:border-bad/60',
    'danger-ghost': 'border border-transparent text-bad hover:border-bad-line hover:bg-bad-soft',
};

/** A button's look, for a `Button` and for a link drawn as one (`ButtonLink`). */
const buttonClass = (variant: ButtonVariant, small: boolean | undefined) => cx(
    'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
    small ? 'px-2.5 sm:h-7 sm:text-xs [&>svg]:size-3.5' : 'px-3 sm:h-8 sm:text-ui [&>svg]:size-4',
    BUTTON_VARIANTS[variant],
);

/**
 * A button with words. `small` for a dense row (an item's actions in a list inside a card), as
 * `IconButton` has it: still a thumb's size on a phone, compact from a tablet up.
 */
export const Button = ({ variant = 'primary', icon, small, className, children, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: ReactNode; small?: boolean }) => (
    <button type="button" {...button} className={cx(buttonClass(variant, small), className)}>
        {icon}
        {children}
    </button>
);

/**
 * A button that copies `text`: for a moment its icon turns to a tick and its words, if any, to
 * "Copied", which a screen reader is told too. One with no words needs a `label`. Where the browser
 * won't copy, a toast says so.
 */
export const CopyButton = ({ text, label, variant = 'secondary', small, className, children }: { text: string; label?: string; variant?: ButtonVariant; small?: boolean; className?: string; children?: ReactNode }) => {
    const [ copied, setCopied ] = useState(false);

    useEffect(() => {
        if (!copied)
            return;

        const timer = setTimeout(() => setCopied(false), 2000);

        return () => clearTimeout(timer);
    }, [ copied ]);

    return (
        <>
            <Button variant={variant} small={small} icon={copied ? <Check /> : <Copy />} aria-label={label} title={label} className={className} onClick={() => void copyText(text).then(setCopied)}>
                {children && (copied ? 'Copied' : children)}
            </Button>
            <span className="sr-only" role="status">{copied ? 'Copied' : ''}</span>
        </>
    );
};

/**
 * A link that looks like a `Button`, a secondary one unless told, for a way to another page among
 * buttons: in a page's header, from a room or a player to their chat, commands, permissions or
 * profile, and to the Import page; `small` among a row's small buttons.
 */
export const ButtonLink = ({ to, icon, variant = 'secondary', small, title, className, children }: { to: string; icon: ReactNode; variant?: ButtonVariant; small?: boolean; title?: string; className?: string; children: ReactNode }) => (
    <Link to={to} title={title} className={cx(buttonClass(variant, small), className)}>
        {icon}
        {children}
    </Link>
);

/**
 * A button that opens the file chooser, drawn as a `Button` of its `variant`: the file chosen is
 * handed to `onFile`, and the chooser is cleared so the same file can be chosen again. `busy` dims
 * it while that file is taken in; `title` says what it takes (the kinds, the most bytes).
 */
export const FileButton = ({ accept, onFile, icon, variant = 'secondary', small, busy, title, children }: {
    accept: string;
    onFile: (file: File) => void;
    icon?: ReactNode;
    variant?: ButtonVariant;
    small?: boolean;
    busy?: boolean;
    title?: string;
    children: ReactNode;
}) => (
    // The input is the label's, so a click anywhere on it opens the chooser; its focus ring is drawn on the label.
    <label title={title} className={cx(buttonClass(variant, small), 'cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent', busy && 'pointer-events-none opacity-50')}>
        {icon}
        {children}
        <input
            type="file"
            accept={accept}
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
                const file = event.target.files?.[0];

                event.target.value = '';

                if (file) onFile(file);
            }}
        />
    </label>
);

/**
 * A button that is only an icon: named for screen readers and on hover. `small` for a dense row
 * (an item in a list inside a card), still a thumb's size on a phone. `tone="bad"` deletes: muted
 * until pointed at, then red.
 */
export const IconButton = ({ label, icon, tone, small, className, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: ReactNode; tone?: 'bad'; small?: boolean }) => (
    <button
        type="button"
        title={label}
        aria-label={label}
        {...button}
        className={cx(
            'grid shrink-0 place-items-center rounded-lg border border-transparent transition',
            small ? 'size-10 sm:size-7 [&>svg]:size-3.5' : 'size-10 sm:size-8 [&>svg]:size-4',
            tone === 'bad' ? 'text-muted hover:border-bad-line hover:bg-bad-soft hover:text-bad' : 'text-muted hover:border-line hover:bg-subtle hover:text-ink',
            'disabled:pointer-events-none disabled:opacity-50',
            className,
        )}
    >
        {icon}
    </button>
);

/** An action in words: in the accent, underlined when pointed at. */
const TEXT_LOOK = 'rounded font-medium text-accent hover:underline disabled:pointer-events-none disabled:opacity-50';

/**
 * A small one, beside what it acts on (12px, an icon before or after its words); `inline`, one
 * inside a sentence or a value, the size of the words around it, and wrapping with them.
 */
const textAction = (inline: boolean | undefined) => (inline ? TEXT_LOOK : `inline-flex items-center gap-0.5 text-xs ${TEXT_LOOK} [&>svg]:size-3.5`);

/** A small action in words, in the accent: "all", "none", "open all", beside what it acts on. */
export const TextButton = ({ className, inline, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { inline?: boolean }) => (
    <button type="button" {...button} className={cx(textAction(inline), className)} />
);

/**
 * A small link in words, in the accent: a card's "The whole log ›" or "All settings"; `inline`,
 * one in a sentence or a value ("Owned by Bill", "go back to the catalog").
 */
export const TextLink = ({ to, inline, title, className, children }: { to: string; inline?: boolean; title?: string; className?: string; children: ReactNode }) => (
    <Link to={to} title={title} className={cx(textAction(inline), className)}>{children}</Link>
);

/**
 * A value in a set, in the mono face, with an X that takes it out (`onRemove`, named for screen
 * readers by `removeLabel`): a word on the filter, a layer a piece hides. Its X is 32px on a phone,
 * in a 40px tag, and 24px in a 32px one from a tablet up; it reddens when pointed at, as removing
 * does. `className` for a state only (`border-dashed text-muted`, a value that never applies).
 */
export const ValueTag = ({ children, onRemove, removeLabel, disabled, title, className }: { children: ReactNode; onRemove?: () => void; removeLabel?: string; disabled?: boolean; title?: string; className?: string }) => (
    <span title={title} className={cx('inline-flex h-10 items-center gap-1 rounded-md border border-line bg-canvas pl-2.5 font-mono text-xs sm:h-8', onRemove ? 'pr-1' : 'pr-2.5', className)}>
        {children}
        {onRemove && (
            <button
                type="button"
                aria-label={removeLabel}
                title={removeLabel}
                disabled={disabled}
                onClick={onRemove}
                className="grid size-8 place-items-center rounded text-muted transition-colors hover:bg-bad-soft hover:text-bad disabled:pointer-events-none disabled:opacity-50 sm:size-6 [&>svg]:size-3.5"
            >
                <X />
            </button>
        )}
    </span>
);

/**
 * A pill that is on or off: a quick value to pick, or a filter to narrow a list by (a list's
 * toolbar has its filters so, "Online only", rather than switches). `large` for one among a
 * toolbar's controls: a thumb's size on a phone, a field's height from a tablet up.
 */
export const Chip = ({ active, large, className, children, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; large?: boolean }) => (
    <button
        type="button"
        aria-pressed={active}
        {...button}
        className={cx(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors disabled:pointer-events-none disabled:opacity-50 [&>svg]:size-3.5',
            large ? 'h-10 px-3.5 text-sm font-medium sm:h-8 sm:px-3 sm:text-ui' : 'min-h-8 sm:min-h-7',
            active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:border-accent hover:text-accent',
            className,
        )}
    >
        {children}
    </button>
);

/**
 * When something happened (or will), as how long ago it is ("5 min ago", "in 2 days"), the date
 * and time in full on hover; `format` writes it otherwise (a clock time, for a chat line).
 */
export const Ago = ({ at, format = fromNow, className }: { at: string; format?: (utc: string) => string; className?: string }) => (
    <time dateTime={at} title={formatDateTime(at)} className={className}>{format(at)}</time>
);

/** A fact and its value on one line; `mono` for a value that is code (a hash, a path, an id). */
export const Kv = ({ label, mono, children }: { label: string; mono?: boolean; children: ReactNode }) => (
    <div className="flex items-baseline justify-between gap-4 border-t border-line px-4 py-2.5 text-ui first:border-t-0">
        <dt className="shrink-0 text-muted">{label}</dt>
        <dd className={cx('min-w-0 text-right', mono && 'font-mono')}>{children}</dd>
    </div>
);

/*
 * A table's cells keep to their column's edge: a header's words start (or, `text-right`, end) where
 * its cells' do, as both have the same padding. Padding is chosen with `dense`, never with
 * `className`: two padding classes on one element are settled by the stylesheet's order, not by
 * which was given last. A header is left-aligned by the base styles (index.css), so `text-right`
 * or `text-center` in `className` turns it.
 */

/**
 * Each cell of a table's body named by its column's header (`data-label`), for a phone's stacked
 * rows (`.table-stack`, index.css), where the headers are not shown. Kept as rows come and go.
 */
const useCellLabels = (box: RefObject<HTMLDivElement | null>) => {
    useLayoutEffect(() => {
        const table = box.current?.querySelector('table');

        if (!table)
            return;

        const label = () => {
            const heads = [ ...table.querySelectorAll('thead th') ].map(th => th.textContent?.trim() ?? '');

            for (const row of table.querySelectorAll('tbody tr')) {
                let column = 0;

                for (const cell of row.children) {
                    const text = heads[column] ?? '';

                    if (cell instanceof HTMLElement && cell.dataset.label !== text)
                        cell.dataset.label = text;

                    column += (cell as HTMLTableCellElement).colSpan || 1;
                }
            }
        };

        label();

        const observer = new MutationObserver(label);

        observer.observe(table, { childList: true, subtree: true });

        return () => observer.disconnect();
    }, [ box ]);
};

/**
 * A table in a card, its `thead` and `tbody` as children: as wide as the card, scrolling sideways
 * in itself when its columns don't fit, and its last row's rule left to the card's own edge. On a
 * phone each row stands as a card of its own, a line for each cell with its column's name before
 * it, so nothing scrolls sideways. `className` is the box's (`hidden sm:block`, where a phone lists
 * the rows another way).
 */
export const Table = ({ children, className }: { children: ReactNode; className?: string }) => {
    const box = useRef<HTMLDivElement>(null);

    useCellLabels(box);

    return (
        <div ref={box} className={cx('table-stack overflow-x-auto', className)}>
            <table className="w-full text-sm [&>tbody>tr:last-child>td]:border-b-0">{children}</table>
        </div>
    );
};

/**
 * A table's column header. With `sort` (a key the table sorts by) and `sorting`, a click sorts the
 * table by it, as a <c>RowList</c>'s headers do. `dense` for a small table inside a box of a card
 * (12px from the edge rather than 16px), with its cells `dense` too.
 */
export const Th = ({ children, className, sort, first, sorting, dense }: { children?: ReactNode; className?: string; sort?: string; first?: SortDir; sorting?: Sorting; dense?: boolean }) => (
    <th
        aria-sort={sort && sorting?.order?.sort === sort ? (sorting.order.dir === 'asc' ? 'ascending' : 'descending') : undefined}
        className={cx('border-b border-line', LABEL_CLASS, dense ? 'px-3 py-1.5' : 'px-4 py-2', className)}
    >
        {sort && sorting ? <SortButton label={children} sort={sort} first={first} sorting={sorting} /> : children}
    </th>
);

/** A table's cell, padded as its column's `Th`; `span` columns wide. */
export const Td = ({ children, className, dense, span }: { children?: ReactNode; className?: string; dense?: boolean; span?: number }) => (
    <td colSpan={span} className={cx('border-b border-line align-middle', dense ? 'px-3 py-2' : 'px-4 py-2.5', className)}>{children}</td>
);

/**
 * What shows where a list has nothing. Inside a card, a line; `framed`, a dashed box of its own
 * for a page or a tool's results area, with `icon` over the words (coloured by the caller).
 */
export const EmptyState = ({ children, icon, framed }: { children: ReactNode; icon?: ReactNode; framed?: boolean }) => (
    framed
        ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-16 text-center [&>svg]:size-8">
                    {icon}
                    <p className="max-w-md text-sm text-muted">{children}</p>
                </div>
            )
        : <p className="px-4 py-8 text-center text-sm text-muted">{children}</p>
);

const ICON_TILE_TONES = {
    accent: 'bg-accent-soft text-accent',
    muted: 'bg-subtle text-muted',
    good: 'bg-good-soft text-good',
    warn: 'bg-warn-soft text-warn',
    solid: 'bg-accent-solid text-on-accent',
};

/**
 * An icon in a tinted tile, before what it stands for: a page's title, a tool's card, a row of a
 * list (a currency, a task, a theme), `muted` while that is off. 40px with a 20px icon; `small`,
 * 32px with a 16px one, for a dense row.
 */
export const IconTile = ({ children, tone = 'accent', small, className }: { children: ReactNode; tone?: keyof typeof ICON_TILE_TONES; small?: boolean; className?: string }) => (
    <span
        aria-hidden
        className={cx('grid shrink-0 place-items-center', small ? 'size-8 rounded-lg [&>svg]:size-4' : 'size-10 rounded-xl [&>svg]:size-5', ICON_TILE_TONES[tone], className)}
    >
        {children}
    </span>
);

/**
 * A picture from the game (a furni's icon, a badge) in a well of its own, before its name in a row
 * or a field: 40px, or `large` 48px beside a field it is the picture of. `className` for a size
 * from a breakpoint (`sm:size-8`) or a dashed edge, never a base size.
 */
export const Thumb = ({ children, large, className }: { children?: ReactNode; large?: boolean; className?: string }) => (
    <span className={cx('grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-canvas', large ? 'size-12' : 'size-10', className)}>
        {children}
    </span>
);

/** A player's initials in a coloured tile, the colour picked from their id so it stays theirs. */
export const Avatar = ({ id, name, figure, large, className }: { id: number; name: string; figure?: string; large?: boolean; className?: string }) => {
    const imager = useClientAssets()?.imager;
    const url = figure ? avatarUrl(imager, figure, { size: large ? 'l' : 'n', headOnly: true, crop: true, direction: 2, headDirection: 2 }) : null;
    const [ failed, setFailed ] = useState<string | null>(null);
    const drawn = url !== null && failed !== url;

    return (
        <span
            aria-hidden
            className={cx('grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg text-xs font-semibold text-[#111315] sm:size-10', className)}
            style={{ background: drawn ? `color-mix(in srgb, ${AVATAR_COLOURS[Math.abs(id) % AVATAR_COLOURS.length]} 35%, var(--color-subtle))` : AVATAR_COLOURS[Math.abs(id) % AVATAR_COLOURS.length] }}
        >
            {/* Their head as the client draws it, from the hotel's imager; their initials without one. */}
            {drawn
                ? <img key={url} src={url} alt="" loading="lazy" className="max-w-none [image-rendering:pixelated]" onError={() => setFailed(url)} />
                : name.slice(0, 2).toUpperCase()}
        </span>
    );
};

const AVATAR_COLOURS = [ '#9CC3FF', '#B79CFF', '#F2C46B', '#86DCC8', '#FFB4A2', '#A6E3A1' ];
