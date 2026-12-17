import { useEffect, useState } from 'react';

import type { CompareEntry, ComparePropertyEdit, CompareWindow, DiffChange } from '#/api/bundles';
import { TextButton } from '#/components/ui';
import { cx } from '#/lib/cx';
import { formatBytes } from '#/lib/format';

/**
 * What differs between two copies of a bundle, as every comparison shows it: a publish target's
 * copy against the hotel's (`CompareModal`), and the hotel's window templates against Habbo's
 * (`TemplateCompareModal`).
 */

const SIGNS: Record<DiffChange, string> = { added: '+', removed: '-', changed: '~' };

const SIGN_COLOURS: Record<DiffChange, string> = { added: 'text-good', removed: 'text-bad', changed: 'text-warn' };

/** Images shown with their thumbnails at once; past this, a click shows them. */
const THUMBS_AT_ONCE = 24;

/** A window's changed elements shown at once; past this, a click shows the rest. */
const ELEMENTS_AT_ONCE = 30;

/** A window's id without its library (`habbo-catalog-com/catalog_xml` is `catalog_xml`). */
const shortId = (id: string) => id.slice(id.indexOf('/') + 1);

export const Sign = ({ change }: { change: DiffChange }) => <span className={cx('w-3 shrink-0 text-center font-mono font-semibold', SIGN_COLOURS[change])}>{SIGNS[change]}</span>;

/** Each name once, with how many times it is there. */
const counted = (names: string[]) => [ ...names.reduce((counts, name) => counts.set(name, (counts.get(name) ?? 0) + 1), new Map<string, number>()) ];

/** Names in a line, each signed: `+offer_source_1 -sort`. */
const Names = ({ label, added, removed }: { label: string; added: string[]; removed: string[] }) => added.length + removed.length === 0
    ? null
    : (
            <p className="text-xs text-muted">
                {`${label}: `}
                {([ [ 'added', added ], [ 'removed', removed ] ] as const).flatMap(([ change, names ]) => counted(names).map(([ name, times ]) => (
                    <span key={`${change}${name}`} className={cx('mr-2 font-mono break-words', SIGN_COLOURS[change])}>{`${SIGNS[change]}${name}${times > 1 ? ` x${times}` : ''}`}</span>
                )))}
            </p>
        );

/** A property's value as it is read: a colour as its hex, none as a dash. */
const valueOf = (property: string, value: string | null) => {
    if (value === null)
        return '-';

    if (property === 'color' && /^-?\d+$/.test(value))
        return `#${(Number(value) >>> 0).toString(16).padStart(6, '0')}`;

    return value === '' ? '""' : value;
};

/** Properties with both their values: `height 14 → 16, y 96 → 95`. */
const Edits = ({ edits }: { edits: ComparePropertyEdit[] }) => (
    <span className="break-words">
        {edits.map(({ property, before, after }, index) => (
            <span key={property}>
                {index > 0 && ', '}
                {property} {valueOf(property, before)} → <span className="text-ink">{valueOf(property, after)}</span>
            </span>
        ))}
    </span>
);

const WindowItem = ({ window }: { window: CompareWindow }) => {
    const [ all, setAll ] = useState(false);
    const changed = all ? window.elementsChanged : window.elementsChanged.slice(0, ELEMENTS_AT_ONCE);
    const named = window.edits.length + window.elementsChanged.length + window.elementsAdded.length + window.elementsRemoved.length;

    return (
        <li className="flex gap-2 text-xs">
            <Sign change={window.change} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-mono break-words" title={window.id}>{shortId(window.id)}</span>
                {window.edits.length > 0 && <p className="text-muted">{'window: '}<span className="font-mono"><Edits edits={window.edits} /></span></p>}
                <Names label="elements" added={window.elementsAdded} removed={window.elementsRemoved} />
                {changed.length > 0 && (
                    <ul className="flex flex-col gap-0.5 font-mono text-muted">
                        {changed.map(({ element, edits }, index) => (
                            <li key={index}><span className={SIGN_COLOURS.changed}>{`${SIGNS.changed}${element}`}</span> <Edits edits={edits} /></li>
                        ))}
                    </ul>
                )}
                {changed.length < window.elementsChanged.length && (
                    <div><TextButton onClick={() => setAll(true)}>{`Show the other ${(window.elementsChanged.length - changed.length).toLocaleString()} elements`}</TextButton></div>
                )}
                <Names label="text keys" added={window.textKeysAdded} removed={window.textKeysRemoved} />
                {window.change === 'changed' && named === 0 && <p className="text-muted">The same elements, in another order or inside others.</p>}
            </div>
        </li>
    );
};

export const CompareWindows = ({ windows }: { windows: CompareWindow[] }) => (
    <section aria-label="Windows" className="flex flex-col gap-1">
        <h4 className="text-xs font-semibold">{`Windows (${windows.length})`}</h4>
        <ul className="flex flex-col gap-1.5">
            {windows.map(window => <WindowItem key={window.id} window={window} />)}
        </ul>
    </section>
);

type Side = 'before' | 'after';

/** Fetches an image by its name as one copy holds it. Kept the same between renders: a new one fetches again. */
export type CompareImage = (name: string, side: Side) => Promise<Blob>;

const isImage = (name: string) => /\.(png|gif)$/i.test(name);

/** An image as one side holds it, fetched with the session (an `<img>` alone can't send it). */
const Thumb = ({ name, side, label, image }: { name: string; side: Side; label: string; image: CompareImage }) => {
    const [ url, setUrl ] = useState<string | null>(null);

    useEffect(() => {
        let made: string | null = null;
        let live = true;

        image(name, side).then((blob) => {
            if (!live)
                return;

            made = URL.createObjectURL(blob);
            setUrl(made);
        }).catch(() => setUrl(null));

        return () => {
            live = false;

            if (made) URL.revokeObjectURL(made);
        };
    }, [ name, side, image ]);

    return (
        <figure className="flex flex-col items-center gap-0.5">
            <div className="grid size-16 place-items-center rounded-md border border-line bg-[repeating-conic-gradient(var(--color-subtle)_0_25%,transparent_0_50%)] bg-[length:12px_12px]">
                {url && <img src={url} alt={`${name} (${label})`} className="max-h-full max-w-full [image-rendering:pixelated]" />}
            </div>
            <figcaption className="text-2xs text-muted">{label}</figcaption>
        </figure>
    );
};

const sizeOf = (bytes: number | null, width: number | null, height: number | null) => bytes === null
    ? '-'
    : `${width !== null && height !== null ? `${width}x${height}, ` : ''}${formatBytes(bytes)}`;

/** The other files that differ, `total` of them and `entries` the first, an image drawn as each side has it (`sides` names them). */
export const CompareFiles = ({ entries, total, image, sides }: { entries: CompareEntry[]; total: number; image: CompareImage; sides: Record<Side, string> }) => {
    const images = entries.filter(x => isImage(x.name)).length;
    const [ thumbs, setThumbs ] = useState(images <= THUMBS_AT_ONCE);

    return (
        <section aria-label="Files" className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
                <h4 className="text-xs font-semibold">{`Files (${total.toLocaleString()})`}</h4>
                {!thumbs && <TextButton onClick={() => setThumbs(true)}>{`Show the ${images} images`}</TextButton>}
            </div>
            <ul className="flex flex-col gap-1.5">
                {entries.map(entry => (
                    <li key={entry.name} className="flex items-center gap-2 text-xs">
                        <Sign change={entry.change} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-mono" title={entry.name}>{entry.name}</p>
                            <p className="text-muted">{`${sizeOf(entry.bytesBefore, entry.widthBefore, entry.heightBefore)} → ${sizeOf(entry.bytesAfter, entry.widthAfter, entry.heightAfter)}`}</p>
                        </div>
                        {thumbs && isImage(entry.name) && (
                            <div className="flex shrink-0 gap-2">
                                {entry.change !== 'added' && <Thumb name={entry.name} side="before" label={sides.before} image={image} />}
                                {entry.change !== 'removed' && <Thumb name={entry.name} side="after" label={sides.after} image={image} />}
                            </div>
                        )}
                    </li>
                ))}
                {entries.length < total && <li className="text-xs text-muted">{`and ${(total - entries.length).toLocaleString()} more`}</li>}
            </ul>
        </section>
    );
};
