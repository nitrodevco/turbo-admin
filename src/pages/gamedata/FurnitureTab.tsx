import { ChevronRight, ListChecks } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { type BundleKind, useBundles } from '#/api/bundles';
import { FILES, FURNITURE_KINDS, FURNITURE_TAGS, type FurnitureListItem, type FurnitureTag, furnitureTag, type GamedataStatus, IMPORT_CLASH, useFurnitureIds, useFurnitureList, useImport, useImportPreview } from '#/api/gamedata';
import { ListToolbar } from '#/components/ListToolbar';
import { SearchInput } from '#/components/SearchInput';
import { toastError } from '#/components/toast';
import { Badge, Button, CHECK_CLASS, EmptyState, ErrorNotice, Loading, Select } from '#/components/ui';
import { cx } from '#/lib/cx';
import { formatBytes } from '#/lib/format';
import { plural } from '#/lib/plural';
import { BundleDetail } from '#/pages/assets/BundleDetail';
import { BundleIcon } from '#/pages/assets/BundleIcon';
import { FurniThumb } from '#/pages/catalog/ProductIcon';

import { WaitingFromHabbo } from './frame';
import { FurnitureEditor } from './FurnitureEditor';
import { FILTER_GROUPS, type FurnitureFilter, startSearch, UNUSED } from './furnitureFilter';
import { FieldChanges, HabboUpdate, ReviewItem } from './parts';
import { SelectionBar } from './SelectionBar';

/** Habbo's newest release: what taking its furniture in would change. */
export const HabboFurniture = ({ status, defaultOpen }: { status: GamedataStatus; defaultOpen?: boolean }) => {
    const release = status.latestRelease;
    const { data: preview, error } = useImportPreview(release?.id ?? null);
    const take = useImport();
    // The clashing definitions staff say are Habbo's items.
    const [ taken, setTaken ] = useState<Set<number>>(() => new Set());
    const takeAsHabbo = (preview?.items ?? []).flatMap(x => x.action === IMPORT_CLASH && x.definitionId !== null && taken.has(x.definitionId) ? [ x.definitionId ] : []);
    const changes = preview ? preview.added + preview.updated + preview.kept : 0;
    const leftOut = (preview?.clashes ?? 0) - takeAsHabbo.length;

    const toggle = (id: number, on: boolean) => setTaken((before) => {
        const next = new Set(before);

        if (on) next.add(id);
        else next.delete(id);

        return next;
    });

    return (
        <HabboUpdate
            defaultOpen={defaultOpen}
            title="furniture"
            version={release && { name: release.revision.replace(/^PRODUCTION-/, ''), holds: `${release.furnitureCount.toLocaleString()} items`, foundAt: release.foundAt, importedAt: release.importedAt }}
            preview={preview && { ...preview, listed: preview.items.length }}
            error={error}
            extra={preview && (
                <>
                    {preview.clashes > 0 && <span title="Habbo's items whose classname a furni of this hotel's own has. Review them: each is left out unless you take it as Habbo's."><span className="text-bad">{preview.clashes.toLocaleString()}</span> {preview.clashes === 1 ? 'clash' : 'clashes'}</span>}
                    {preview.filesToRead > 0 && <span>{preview.filesToRead.toLocaleString()} files to read</span>}
                </>
            )}
            file={FILES.furnitureData}
            canManage={status.canManage}
            canTake={!!preview && (changes > 0 || preview.filesToRead > 0 || preview.clashes > 0)}
            takeDisabled={!!preview && changes === 0 && preview.filesToRead === 0 && takeAsHabbo.length === 0}
            confirm={preview
                ? {
                        title: `Take in Habbo ${preview.release.revision}?`,
                        body: [
                            `${preview.filesToRead} furniture files are read first, then ${preview.added} furniture are added and ${preview.updated} updated.`,
                            takeAsHabbo.length > 0 && `${takeAsHabbo.length} of this hotel's own furni ${takeAsHabbo.length === 1 ? 'is' : 'are'} taken as Habbo's, as reviewed.`,
                            leftOut > 0 && `${leftOut} of Habbo's items ${leftOut === 1 ? 'is' : 'are'} left out, as this hotel has a furni of its own under ${leftOut === 1 ? 'its' : 'their'} classname.`,
                            'It runs in the background and can be rolled back from the history.',
                        ].filter(Boolean).join(' '),
                    }
                : { title: '' }}
            onTake={() => preview && take.mutate({ releaseId: preview.release.id, takeAsHabbo })}
            taking={take.isPending}
            takeError={take.error}
        >
            {preview?.items.map(item => (
                <ReviewItem key={`${item.productType}:${item.className}`} action={item.action} name={item.className} kind={FURNITURE_KINDS[item.productType]}>
                    {item.action === IMPORT_CLASH && item.definitionId !== null
                        ? (
                                <div className="flex flex-col gap-1.5">
                                    <span className="text-xs text-muted">This hotel has a furni of its own under this classname. Habbo's item is left out unless it is the same furni.</span>
                                    {status.canManage && (
                                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                                            <input type="checkbox" checked={taken.has(item.definitionId)} onChange={event => toggle(item.definitionId!, event.target.checked)} className={CHECK_CLASS} />
                                            It is Habbo's item: take it as Habbo's, as below
                                        </label>
                                    )}
                                    <FieldChanges fields={item.fields} />
                                </div>
                            )
                        : item.fields.length === 0 ? <span className="text-xs text-muted">new, sprite {item.spriteId}</span> : <FieldChanges fields={item.fields} />}
                </ReviewItem>
            ))}
        </HabboUpdate>
    );
};

const Tags = ({ tags }: { tags: FurnitureTag[] }) => (
    <span className="flex flex-wrap gap-1">
        {FURNITURE_TAGS.filter(x => tags.includes(x.value)).map(x => (
            <span key={x.value} title={x.meaning}><Badge tone={x.tone}>{x.label}</Badge></span>
        ))}
    </span>
);

/** The bundle a definition is drawn from, in a few words: where it came from, its revision and size, the posters' for the poster item, or that there is none. */
const BundleCell = ({ item }: { item: FurnitureListItem }) => (
    <span className="hidden w-36 shrink-0 flex-col items-end gap-0.5 text-right font-mono text-2xs md:flex">
        {item.posters
            ? (
                    <>
                        <span className="text-ink">posters</span>
                        <span className="text-muted">{plural(item.posters, 'bundle')}</span>
                    </>
                )
            : item.bundleSize === null
                ? <span className={item.tags.includes('bundle-failed') ? 'text-bad' : 'text-bad/80'}>{item.tags.includes('bundle-failed') ? 'failed' : 'no bundle'}</span>
                : (
                        <>
                            <span className="text-ink">{item.bundleSource === 'upload' ? 'upload' : `rev ${item.bundleRevision ?? '-'}`}</span>
                            <span className="text-muted">{formatBytes(item.bundleSize)}</span>
                        </>
                    )}
    </span>
);

/** The logic the server runs it with; in red beside the one it has for it when that is not it. */
const LogicCell = ({ item }: { item: FurnitureListItem }) => {
    const wrong = item.tags.includes('logic-mismatch');

    return (
        <span className="hidden w-40 shrink-0 flex-col gap-0.5 font-mono text-2xs lg:flex" title={wrong ? `Runs ${item.logic}; the server has ${item.matchingLogic ?? ''} for it.` : item.logic}>
            <span className={cx('truncate', wrong ? 'text-bad' : 'text-ink')}>{item.logic}</span>
            {wrong && <span className="truncate text-muted">{`→ ${item.matchingLogic ?? ''}`}</span>}
        </span>
    );
};

const DefinitionRow = ({ item, onOpen, picked, onPick }: { item: FurnitureListItem; onOpen: () => void; picked?: boolean; onPick?: (picked: boolean) => void }) => (
    <li className={cx('flex items-center transition-colors', picked && 'bg-accent-soft/50')}>
        {onPick && (
            <label className="grid shrink-0 cursor-pointer place-items-center self-stretch pl-3 sm:pl-4">
                <input type="checkbox" checked={!!picked} onChange={event => onPick(event.target.checked)} aria-label={`Select ${item.className}`} className={CHECK_CLASS} />
            </label>
        )}
        <button
            type="button"
            onClick={onOpen}
            className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-subtle/60 focus-visible:bg-subtle focus-visible:outline-none sm:px-4"
        >
            <FurniThumb name={item.className} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate font-mono text-ui font-medium">{item.className}</span>
                    <span className="truncate text-sm text-muted max-sm:hidden">{item.name}</span>
                </span>
                <Tags tags={item.tags} />
            </span>
            <span className="hidden w-28 shrink-0 truncate text-xs text-muted xl:block" title={item.furniLine ?? undefined}>{item.furniLine || '-'}</span>
            <LogicCell item={item} />
            <BundleCell item={item} />
            <span className="hidden w-16 shrink-0 text-right text-xs text-muted tabular-nums md:block">{item.spriteId}</span>
            <span className="hidden w-12 shrink-0 md:block"><Badge>{FURNITURE_KINDS[item.productType] ?? '?'}</Badge></span>
            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
    </li>
);

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The states a furniture can be in, to narrow the list by, each with how many of those found are in it. */
const FilterSelect = ({ value, counts, searched, onChange }: { value: FurnitureFilter; counts: Partial<Record<FurnitureTag, number>> | undefined; searched: number | undefined; onChange: (value: FurnitureFilter) => void }) => {
    const counted = (label: string, count: number | undefined) => (counts ? `${label} (${(count ?? 0).toLocaleString()})` : label);

    return (
        <Select aria-label="State" value={value} onChange={event => onChange(event.target.value as FurnitureFilter)} className="w-full sm:w-56">
            <option value="">{counted('Any state', searched)}</option>
            {FILTER_GROUPS.map(group => (
                <optgroup key={group.label} label={group.label}>
                    {group.tags.map(tag => <option key={tag} value={tag}>{counted(sentence(furnitureTag(tag).label), counts?.[tag])}</option>)}
                    {group.label === 'Bundles' && <option value={UNUSED}>Unused bundles</option>}
                </optgroup>
            ))}
        </Select>
    );
};

/** What the state chosen means, over the list. */
const FilterMeaning = ({ filter }: { filter: Exclude<FurnitureFilter, ''> }) => (
    <p className="border-b border-line bg-subtle/40 px-3 py-2 text-xs text-muted sm:px-4">
        {filter === UNUSED ? 'Furniture bundles no definition is drawn from. They do no harm; they are only kept and published.' : furnitureTag(filter).meaning}
    </p>
);

/** Every definition, found by words, kind and tag; one opens in the editor. */
const Definitions = ({ status }: { status: GamedataStatus }) => {
    const [ params ] = useSearchParams();
    const [ start ] = useState(() => startSearch(params));
    const [ text, setText ] = useState(start.text);
    const [ type, setType ] = useState<'' | 'floor' | 'wall'>('');
    const [ tag, setTag ] = useState(start.filter);
    const [ page, setPage ] = useState(0);
    // Opened from the search: the piece picked there.
    const [ open, setOpen ] = useState<number | null>(() => Number(params.get('id')) || null);
    // Kept while the list is searched, narrowed and paged through.
    const [ picked, setPicked ] = useState<ReadonlySet<number>>(() => new Set());
    const pickedIds = useMemo(() => [ ...picked ], [ picked ]);
    const found = useFurnitureIds();
    const q = useDeferredValue(text.trim());
    const unused = tag === UNUSED;
    const { data, error, isFetching } = useFurnitureList(q, type, unused ? '' : tag, unused ? 0 : page);
    const { data: unusedBundles } = useBundles('furniture', q, 'unused', page, unused);
    const pageSize = (unused ? unusedBundles?.pageSize : data?.pageSize) ?? 60;
    const [ bundle, setBundle ] = useState<{ kind: BundleKind; name: string } | null>(null);

    const onPage = data?.items.map(x => x.id) ?? [];
    const pickedOnPage = onPage.filter(id => picked.has(id)).length;

    const pick = (ids: number[], on: boolean) => setPicked((current) => {
        const next = new Set(current);

        for (const id of ids) {
            if (on)
                next.add(id);
            else
                next.delete(id);
        }

        return next;
    });

    return (
        <>
            <section className="card overflow-clip">
                <ListToolbar
                    watch={[ q, type, tag, page ]}
                    page={{ offset: page * pageSize, limit: pageSize, total: unused ? unusedBundles?.total : data?.total, onChange: offset => setPage(Math.round(offset / pageSize)) }}
                >
                    <SearchInput
                        value={text}
                        onValueChange={(value) => {
                            setText(value);
                            setPage(0);
                        }}
                        placeholder={unused ? 'Bundle name' : 'Classname, name or id'}
                        aria-label="Find furniture"
                        className="w-full sm:w-64"
                    />
                    <Select
                        aria-label="Kind"
                        value={type}
                        onChange={(event) => {
                            setType(event.target.value as '' | 'floor' | 'wall');
                            setPage(0);
                        }}
                        disabled={unused}
                        className="w-full sm:w-40"
                    >
                        <option value="">Floor and wall</option>
                        <option value="floor">Floor</option>
                        <option value="wall">Wall</option>
                    </Select>
                    <FilterSelect
                        value={tag}
                        counts={data?.tagCounts}
                        searched={data?.searched}
                        onChange={(next) => {
                            setTag(next);
                            setPage(0);
                        }}
                    />
                    {status.canManage && !unused && (
                        <Button
                            variant="secondary"
                            icon={<ListChecks />}
                            title="Select every furniture found, on all pages"
                            disabled={!data?.total || found.isPending}
                            onClick={() => found.mutate({ text: q, type, tag }, { onSuccess: ids => pick(ids, true), onError: toastError })}
                        >
                            {data?.total ? `Select all ${data.total.toLocaleString()}` : 'Select all'}
                        </Button>
                    )}
                </ListToolbar>
                {tag && <FilterMeaning filter={tag} />}

                {unused && (
                    <>
                        {!unusedBundles && <Loading />}
                        {unusedBundles?.items.length === 0 && <EmptyState>{q ? 'No unused bundle has that name.' : 'Every furniture bundle is drawn from by a definition.'}</EmptyState>}
                        {unusedBundles && unusedBundles.items.length > 0 && (
                            <ul className="divide-y divide-line">
                                {unusedBundles.items.map(item => (
                                    <li key={item.name}>
                                        <button
                                            type="button"
                                            onClick={() => setBundle({ kind: 'furniture', name: item.name })}
                                            className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-subtle/60 focus-visible:bg-subtle focus-visible:outline-none sm:px-4"
                                        >
                                            <BundleIcon kind="furniture" name={item.name} />
                                            <span className="flex min-w-0 flex-1 flex-col gap-1">
                                                <span className="truncate font-mono text-ui font-medium text-muted">{item.name}</span>
                                                <span className="flex flex-wrap gap-1">
                                                    <Badge tone="amber">no definition</Badge>
                                                    {item.source === 'upload' && <Badge tone="accent">upload</Badge>}
                                                    {item.error && <Badge tone="red">failed</Badge>}
                                                </span>
                                            </span>
                                            <span className="hidden w-36 shrink-0 flex-col items-end gap-0.5 text-right font-mono text-2xs md:flex">
                                                <span>{item.source === 'upload' ? 'upload' : `rev ${item.revision ?? '-'}`}</span>
                                                <span className="text-muted">{item.error ? '-' : formatBytes(item.size)}</span>
                                            </span>
                                            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}

                {!unused && error && <div className="p-4"><ErrorNotice error={error} /></div>}
                {!unused && !data && !error && <Loading />}
                {!unused && data && data.items.length === 0 && (
                    <EmptyState>{q || type || tag ? 'No furniture is like that.' : 'No furniture yet: take Habbo\'s in from Sync & publish.'}</EmptyState>
                )}
                {!unused && data && data.items.length > 0 && (
                    <>
                        <div className={cx('items-center border-b border-line text-xs font-medium text-muted', status.canManage ? 'flex' : 'hidden md:flex')}>
                            {status.canManage && (
                                <label className="flex min-h-10 shrink-0 cursor-pointer items-center gap-3 self-stretch pl-3 sm:min-h-0 sm:pl-4">
                                    <input
                                        type="checkbox"
                                        aria-label="Select this page"
                                        title="Select this page"
                                        checked={pickedOnPage === onPage.length}
                                        ref={(box) => {
                                            if (box)
                                                box.indeterminate = pickedOnPage > 0 && pickedOnPage < onPage.length;
                                        }}
                                        onChange={event => pick(onPage, event.target.checked)}
                                        className={CHECK_CLASS}
                                    />
                                    <span className="md:hidden">This page</span>
                                </label>
                            )}
                            <div className="hidden min-w-0 flex-1 items-center gap-3 px-4 py-2 md:flex">
                                <span className="w-10 shrink-0" />
                                <span className="flex-1">Furniture</span>
                                <span className="hidden w-28 shrink-0 xl:block">Line</span>
                                <span className="hidden w-40 shrink-0 lg:block">Logic</span>
                                <span className="w-36 shrink-0 text-right">Bundle</span>
                                <span className="w-16 shrink-0 text-right">Sprite</span>
                                <span className="w-12 shrink-0" />
                                <span className="w-4 shrink-0" />
                            </div>
                        </div>
                        <ul className={cx('divide-y divide-line transition-opacity', isFetching && 'opacity-70')}>
                            {data.items.map(item => (
                                <DefinitionRow
                                    key={item.id}
                                    item={item}
                                    onOpen={() => setOpen(item.id)}
                                    picked={picked.has(item.id)}
                                    onPick={status.canManage ? on => pick([ item.id ], on) : undefined}
                                />
                            ))}
                        </ul>
                    </>
                )}
                {!unused && status.canManage && picked.size > 0 && <SelectionBar ids={pickedIds} onClear={() => setPicked(new Set())} />}
            </section>

            <FurnitureEditor id={open} canManage={status.canManage} onClose={() => setOpen(null)} />
            <BundleDetail bundle={bundle} canManage={status.canManage} onClose={() => setBundle(null)} />
        </>
    );
};

/**
 * The hotel's furniture, definitions and bundles in one: what Habbo has waiting, in a line; then
 * every definition with its bundle and what it lacks (a bundle, an offer), to open and change -
 * and the bundles no definition is drawn from, as one more filter of the same list.
 */
export const FurnitureTab = ({ status }: { status: GamedataStatus }) => (
    <>
        <WaitingFromHabbo status={status} data="furniture" bundles="furniture" />
        <Definitions status={status} />
    </>
);
