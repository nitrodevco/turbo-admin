import { useCallback } from 'react';

import { type AssetComparison, type AssetTarget, type BundleKind, comparedImage, type CompareResult, type CompareTexts, useTargetCompare } from '#/api/bundles';
import { Modal, ModalBody } from '#/components/Modal';
import { Ago, Badge, type BadgeTone, EmptyState, ErrorNotice, Loading } from '#/components/ui';
import { formatBytes } from '#/lib/format';
import { plural } from '#/lib/plural';

import { CompareFiles, type CompareImage, CompareWindows, Sign } from './compareParts';

const RESULTS: Record<CompareResult, { label: string; tone: BadgeTone }> = {
    changed: { label: 'changed', tone: 'amber' },
    'stamp-only': { label: 'stamp only', tone: 'green' },
    same: { label: 'same', tone: 'green' },
    'not-on-target': { label: 'not on target', tone: 'accent' },
    unreadable: { label: 'unreadable', tone: 'red' },
};

/** The kinds whose file is a `.nitro` bundle, an image in which is asked for by its name in it. */
const BUNDLE_KINDS = new Set<BundleKind>([ 'furniture', 'effect', 'pet', 'figure', 'template', 'room' ]);

const SOURCES = { habbo: 'from Habbo', upload: 'uploaded', built: 'built by the hotel' };

/** One language's difference, without its language: what languages with the same difference share. */
const textsKey = (texts: CompareTexts) => JSON.stringify([ texts.added, texts.removed, texts.changed, texts.edits ]);

const count = (n: number, what: string) => `${n.toLocaleString()} ${what}`;

/** Each language's texts, the languages that differ alike shown together (`en, de, fr: 11 removed`). */
const Texts = ({ texts }: { texts: CompareTexts[] }) => {
    const groups = new Map<string, { languages: string[]; texts: CompareTexts }>();

    for (const language of texts) {
        const key = textsKey(language);
        const group = groups.get(key);

        if (group)
            group.languages.push(language.language);
        else
            groups.set(key, { languages: [ language.language ], texts: language });
    }

    return (
        <section aria-label="Texts" className="flex flex-col gap-1">
            <h4 className="text-xs font-semibold">{`Texts (${plural(texts.length, 'language')})`}</h4>
            {[ ...groups.values() ].map(({ languages, texts: group }) => (
                <details key={languages.join()} className="text-xs">
                    <summary className="cursor-pointer">
                        <span className="font-mono">{languages.join(', ')}</span>
                        {languages.length > 1 && <span className="text-muted">{` (${languages.length})`}</span>}
                        {': '}
                        {[ group.added && count(group.added, 'added'), group.removed && count(group.removed, 'removed'), group.changed && count(group.changed, 'changed') ].filter(Boolean).join(', ')}
                    </summary>
                    <ul className="mt-1 flex flex-col gap-0.5 pl-4">
                        {group.edits.map(edit => (
                            <li key={edit.key} className="flex gap-2">
                                <Sign change={edit.change} />
                                <span className="shrink-0 font-mono">{edit.key}</span>
                                <span className="min-w-0 truncate text-muted" title={`${edit.before ?? ''} -> ${edit.after ?? ''}`}>
                                    {edit.change === 'changed' ? `"${edit.before}" -> "${edit.after}"` : `"${edit.after ?? edit.before}"`}
                                </span>
                            </li>
                        ))}
                        {group.edits.length < group.added + group.removed + group.changed && (
                            <li className="text-muted">{`and ${(group.added + group.removed + group.changed - group.edits.length).toLocaleString()} more`}</li>
                        )}
                    </ul>
                </details>
            ))}
        </section>
    );
};

/** Where the hotel's copy came from and when it changed, and the build stamp of each copy. */
const Provenance = ({ item }: { item: AssetComparison }) => (
    <p className="text-xs text-muted">
        {item.source ? `Hotel's copy ${SOURCES[item.source]}` : 'Hotel\'s copy'}
        {item.updatedAt && <>, changed <Ago at={item.updatedAt} /></>}
        {(item.stampBefore || item.stampAfter) && (
            <>
                {', build '}
                <span className="font-mono">{item.stampBefore ?? '-'}</span>
                {' -> '}
                <span className="font-mono">{item.stampAfter ?? '-'}</span>
            </>
        )}
        {item.targetSize !== null && `. Target's copy ${formatBytes(item.targetSize)}, hotel's ${formatBytes(item.size)}`}
        {item.targetSize !== null && !item.targetAsRecorded && <span className="text-warn"> (not the copy recorded as sent: it changed on the target)</span>}
    </p>
);

/** The two copies compared, as an image's captions name them. */
const SIDES = { before: 'target', after: 'hotel' };

const Comparison = ({ targetId, item }: { targetId: number; item: AssetComparison }) => {
    const bundle = BUNDLE_KINDS.has(item.kind);
    const image = useCallback<CompareImage>(
        (name, side) => comparedImage(targetId, item.path, bundle ? name : null, side === 'before' ? 'target' : 'hotel'),
        [ targetId, item.path, bundle ],
    );

    return (
        <li aria-label={item.path} className="flex flex-col gap-2 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-2">
                <Badge tone={RESULTS[item.result].tone}>{RESULTS[item.result].label}</Badge>
                <span className="min-w-0 flex-1 truncate font-mono text-sm" title={item.path}>{item.path}</span>
            </div>
            <Provenance item={item} />
            {item.result === 'stamp-only' && <p className="text-xs">Only the build stamp differs: sending it changes nothing for players.</p>}
            {item.result === 'same' && <p className="text-xs">They hold the same: sending it changes nothing for players.</p>}
            {item.result === 'not-on-target' && <p className="text-xs">The target holds no copy of it: a publish sends it again.</p>}
            {item.problem && <p className="text-xs text-bad">{item.problem}</p>}
            {item.windows.length > 0 && <CompareWindows windows={item.windows} />}
            {item.texts.length > 0 && <Texts texts={item.texts} />}
            {item.entries.length > 0 && <CompareFiles entries={item.entries} total={item.entriesChanged} image={image} sides={SIDES} />}
        </li>
    );
};

/** What a "compare all" found, in a line: `20 changed files: 17 stamp only, 3 changed`. */
const summary = (items: AssetComparison[], total: number) => {
    const counts = new Map<CompareResult, number>();

    for (const item of items)
        counts.set(item.result, (counts.get(item.result) ?? 0) + 1);

    const parts = [ ...counts ].map(([ result, n ]) => `${n.toLocaleString()} ${RESULTS[result].label}`).join(', ');

    return `${plural(total, 'changed file')}${items.length < total ? ` (the ${items.length} largest compared)` : ''}: ${parts}`;
};

/**
 * What changed in a file a target holds an older copy of (`path`), or in every changed file
 * (`path` empty): the target's copy, read through the target, against the hotel's. Files that differ
 * only in the build stamp are listed together after the real changes.
 */
export const CompareModal = ({ target, path, onClose }: { target: AssetTarget; path: string | null; onClose: () => void }) => {
    const { data, error } = useTargetCompare(path === null ? null : target.id, path ?? '');
    const real = data?.items.filter(x => x.result !== 'stamp-only' && x.result !== 'same') ?? [];
    const quiet = data?.items.filter(x => x.result === 'stamp-only' || x.result === 'same') ?? [];

    return (
        <Modal open={path !== null} onClose={onClose} title={`${target.name}: ${path ? `compare ${path.split('/').pop()}` : 'compare all changed'}`} className="sm:h-fit! sm:max-w-3xl">
            {error && <ModalBody><ErrorNotice error={error} /></ModalBody>}
            {!data && !error && <Loading />}
            {data && data.items.length === 0 && <EmptyState>Nothing is pending as changed.</EmptyState>}
            {data && data.items.length > 0 && (
                <>
                    {!path && <p className="border-b border-line px-4 sm:px-5 py-2 text-xs text-muted">{summary(data.items, data.total)}</p>}
                    <ul aria-label={`${target.name}: compared`} className="divide-y divide-line">
                        {real.map(item => <Comparison key={item.path} targetId={target.id} item={item} />)}
                        {path && quiet.map(item => <Comparison key={item.path} targetId={target.id} item={item} />)}
                        {!path && quiet.length > 0 && (
                            <li aria-label="No change for players" className="flex flex-col gap-1 px-4 sm:px-5 py-3">
                                <h4 className="text-xs font-semibold">{`No change for players (${quiet.length})`}</h4>
                                <ul className="flex flex-col gap-0.5">
                                    {quiet.map(item => (
                                        <li key={item.path} className="flex items-center gap-2 text-xs">
                                            <Badge tone="green">{RESULTS[item.result].label}</Badge>
                                            <span className="min-w-0 flex-1 truncate font-mono" title={item.path}>{item.path}</span>
                                            {item.stampBefore && item.stampAfter && <span className="shrink-0 font-mono text-muted">{`${item.stampBefore} -> ${item.stampAfter}`}</span>}
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        )}
                    </ul>
                </>
            )}
        </Modal>
    );
};
