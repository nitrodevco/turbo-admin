import { Check, Link2, RotateCcw } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { type TextEntry, useTextSearch } from '#/api/gamedata';
import { FieldLabel, Input } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';

/** The text keys a caption shows: each `${key}` in it. */
const captionKeys = (caption: string) => [ ...caption.matchAll(/\$\{([^}]+)\}/g) ].map(match => match[1]!);

/** The key a caption is, when it is one external text and nothing else. */
const linkOf = (caption: string) => /^\$\{([^}]+)\}$/.exec(caption)?.[1];

type Option
    = | { kind: 'typed' }
        | { kind: 'words'; key: string }
        | { kind: 'link'; entry: TextEntry }
        | { kind: 'own' };

/** A key the caption links, marked beside its label: the external text it shows. */
export const TextKeyChip = ({ textKey }: { textKey: string }) => (
    <span title={`From the external texts: ${textKey}`} className="inline-flex min-w-0 items-center gap-1 rounded bg-accent-soft px-1.5 py-px font-mono text-2xs text-accent">
        <Link2 className="size-3 shrink-0" aria-hidden />
        <span className="truncate">{textKey}</span>
    </span>
);

interface CaptionInputProps {
    /** The caption the patch sets; undefined while it is the element's own. */
    value: string | undefined;
    own: string | null | undefined;
    onChange: (caption: string | undefined) => void;
    /** What a linked text says now; the hotel's text when not given. */
    wordsOf?: (key: string, entry: TextEntry | undefined) => string | undefined;
    /** Changes what a linked text says, in every window showing it: offered once its words are typed over. */
    onWords?: (key: string, words: string, entry: TextEntry | undefined) => void;
    /** Under the field, about the text it links. */
    note?: (key: string, entry: TextEntry | undefined) => ReactNode;
    disabled?: boolean;
}

/**
 * What an element says: words typed in (its own text, drawn as typed), or an external text picked
 * from the drop-down that opens under it, found by what it says or by its key (the caption becomes
 * `${key}`, marked beside the label, and the field shows its words). Typed over a linked text, it
 * offers to change that text's words instead, everywhere it shows. Each change is drawn at once.
 */
export const CaptionInput = ({ value, own, onChange, wordsOf, onWords, note, disabled }: CaptionInputProps) => {
    const id = useId();
    const list = useRef<HTMLUListElement>(null);
    const [ open, setOpen ] = useState(false);
    const [ active, setActive ] = useState(0);
    // The text the caption linked when the field was entered.
    const [ from, setFrom ] = useState<string | undefined>(undefined);
    const caption = value ?? own ?? '';
    const linked = linkOf(caption);
    const { data: linkedFound } = useTextSearch(linked ?? '', 0);
    const entryOf = (key: string | undefined, items: readonly TextEntry[] | undefined) => (key === undefined ? undefined : items?.find(item => item.key === key));
    const linkedEntry = entryOf(linked, linkedFound?.items);
    const shown = linked !== undefined ? (wordsOf ? wordsOf(linked, linkedEntry) : linkedEntry?.value) ?? '' : caption;
    const query = useDebounced(open ? shown.trim() : '', 200);
    const { data: found, isFetching } = useTextSearch(query.length >= 2 ? query : '', 0);
    const ownLink = own ? linkOf(own) : undefined;
    // Words typed over a linked text can be its new words instead: the one it linked when entered, else its own caption's.
    const wordsKey = (linked === undefined) && (shown !== '') ? from ?? ownLink : undefined;
    const { data: wordsFound } = useTextSearch(wordsKey ?? '', 0);
    const wordsEntry = entryOf(wordsKey, wordsFound?.items);

    const matches = query.length >= 2 ? (found?.items ?? []).filter(item => item.key !== linked).slice(0, 8) : [];
    const options: Option[] = [
        ...(linked === undefined && shown !== '' ? [ { kind: 'typed' } as const ] : []),
        ...(onWords && wordsKey !== undefined ? [ { kind: 'words', key: wordsKey } as const ] : []),
        ...(linkedEntry ? [ { kind: 'link', entry: linkedEntry } as const ] : []),
        ...matches.map(entry => ({ kind: 'link', entry }) as const),
        ...(value !== undefined && own ? [ { kind: 'own' } as const ] : []),
    ];

    useEffect(() => {
        list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [ active ]);

    const set = (next: string | undefined) => onChange(next === own ? undefined : next);

    const pick = (option: Option | undefined) => {
        if (option?.kind === 'words') {
            onWords?.(option.key, shown, wordsEntry);
            set(`\${${option.key}}`);
        } else if (option?.kind === 'link') set(`\${${option.entry.key}}`);
        else if (option?.kind === 'own') onChange(undefined);

        setOpen(false);
    };

    const keys = (event: KeyboardEvent) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            setActive(current => Math.max(0, Math.min(options.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1))));
        } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            pick(options[active]);
        } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
        }
    };

    const row = (option: Option): ReactNode => {
        switch (option.kind) {
            case 'typed':
                return <span className="min-w-0 flex-1 truncate">{`“${shown}”`}<span className="ml-1.5 text-muted">as its own text</span></span>;
            case 'words':
                return <span className="min-w-0 flex-1 truncate">Change the words of <span className="font-mono">{option.key}</span> instead</span>;
            case 'link':
                return (
                    <>
                        <span className="min-w-0 flex-1 truncate">{option.entry.value || <span className="text-muted">(empty)</span>}</span>
                        <span className="max-w-[45%] shrink-0 truncate font-mono text-2xs text-muted">{option.entry.key}</span>
                    </>
                );
            case 'own':
                return <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate"><RotateCcw className="size-3 shrink-0 text-muted" aria-hidden />Back to its own<span className={cx('truncate text-muted', ownLink !== undefined && 'font-mono text-2xs')}>{ownLink ?? `“${own}”`}</span></span>;
        }
    };

    const isCurrent = (option: Option) => (option.kind === 'typed') || ((option.kind === 'link') && (option.entry.key === linked));

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
                <FieldLabel htmlFor={`${id}-input`}>Text</FieldLabel>
                {captionKeys(caption).map(key => <TextKeyChip key={key} textKey={key} />)}
            </div>
            <div className="relative">
                <Input
                    id={`${id}-input`}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={open}
                    aria-controls={`${id}-list`}
                    aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
                    value={shown}
                    placeholder={linked ?? 'Type, or find an external text'}
                    disabled={disabled}
                    onFocus={() => {
                        setFrom(linked);
                        setActive(0);
                        setOpen(true);
                    }}
                    onClick={() => setOpen(true)}
                    onBlur={() => setOpen(false)}
                    onChange={(event) => {
                        set(event.target.value);
                        setActive(0);
                        setOpen(true);
                    }}
                    onKeyDown={keys}
                />
                {open && (
                    <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Texts" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-line bg-surface py-1 shadow-pop">
                        {options.length === 0 && (
                            <li className="px-3 py-2 text-xs text-muted">{query.length < 2 ? 'Type to find an external text.' : isFetching ? 'Finding…' : 'No external text says that.'}</li>
                        )}
                        {options.map((option, index) => (
                            <li
                                key={option.kind === 'link' ? option.entry.key : option.kind}
                                id={`${id}-${index}`}
                                data-index={index}
                                role="option"
                                aria-selected={isCurrent(option)}
                                onPointerEnter={() => setActive(index)}
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => pick(option)}
                                className={cx(
                                    'mx-1 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-ui',
                                    index === active ? 'bg-accent-soft text-accent' : 'text-ink',
                                    (option.kind === 'own') && (index > 0) && 'mt-1',
                                )}
                            >
                                {row(option)}
                                {isCurrent(option) && <Check className="size-3.5 shrink-0" aria-hidden />}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {linked !== undefined && note?.(linked, linkedEntry)}
        </div>
    );
};
