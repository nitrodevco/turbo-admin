import { ChevronRight } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router';

import { type AssetBundle, type AssetSyncPending, type BundleKind, bundleNoun, type BundleStatus, isBundleKind, useBundles, useSyncPreview } from '#/api/bundles';
import { ListToolbar } from '#/components/ListToolbar';
import { SearchInput } from '#/components/SearchInput';
import { Badge, EmptyState, ErrorNotice, Loading, Select } from '#/components/ui';
import { cx } from '#/lib/cx';
import { formatBytes } from '#/lib/format';

import { BundleDetail } from './BundleDetail';
import { BundleIcon } from './BundleIcon';

const STATUSES: { value: BundleStatus; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'ok', label: 'OK' },
    { value: 'failed', label: 'Failed' },
    { value: 'unused', label: 'Unused' },
];

/** What loads a bundle, in a few words: its effect ids, or its pet type. */
const idsOf = (bundle: AssetBundle) => {
    if (bundle.ids.length === 0)
        return null;

    if (bundle.kind === 'pet')
        return `type ${bundle.ids.join(', ')}`;

    const shown = bundle.ids.slice(0, 6).join(', ');

    return `${bundle.ids.length === 1 ? 'id' : 'ids'} ${shown}${bundle.ids.length > 6 ? ` +${bundle.ids.length - 6}` : ''}`;
};

/** A bundle's tags: where it came from when not Habbo, whether it failed, is unused, or Habbo has a newer one. */
const BundleTags = ({ bundle, pending }: { bundle: AssetBundle; pending: AssetSyncPending | undefined }) => (
    <>
        {bundle.source === 'upload' && <Badge tone="accent">upload</Badge>}
        {bundle.error && <Badge tone="red">failed</Badge>}
        {!bundle.used && <Badge tone="amber">unused</Badge>}
        {pending && <Badge tone="accent">{pending.reason === 'updated' ? `Habbo has rev ${pending.habboRevision}` : 'Habbo has it'}</Badge>}
    </>
);

/** The kinds whose list shows each bundle's revision and size; effects and pets are told apart by their ids alone. */
const SHOWS_FILE = new Set<BundleKind>([ 'furniture', 'figure' ]);

const BundleRow = ({ bundle, pending, showsFile, onOpen }: { bundle: AssetBundle; pending: AssetSyncPending | undefined; showsFile: boolean; onOpen: () => void }) => {
    const ids = idsOf(bundle);

    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-subtle/60 focus-visible:bg-subtle focus-visible:outline-none sm:px-4"
            >
                <BundleIcon kind={bundle.kind} name={bundle.name} ids={bundle.ids} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className={cx('truncate font-mono text-ui font-medium', !bundle.used && 'text-muted')}>{bundle.name}</span>
                        <BundleTags bundle={bundle} pending={pending} />
                    </span>
                    {bundle.error
                        ? <span className="truncate text-xs text-bad" title={bundle.error}>{bundle.error}</span>
                        : (
                                <span className="truncate font-mono text-2xs text-muted">
                                    <span className="md:hidden">{(showsFile ? [ bundle.revision !== null ? `rev ${bundle.revision}` : null, ids, formatBytes(bundle.size) ] : [ ids ]).filter(Boolean).join(' · ')}</span>
                                    <span className="max-md:hidden">{ids ?? (bundle.source === 'upload' ? 'uploaded' : 'from Habbo')}</span>
                                </span>
                            )}
                </span>
                {showsFile && (
                    <>
                        <span className="hidden w-24 shrink-0 text-right text-xs text-muted tabular-nums md:block">{bundle.revision ?? '-'}</span>
                        <span className="hidden w-20 shrink-0 text-right text-xs text-muted tabular-nums md:block">{bundle.error ? '-' : formatBytes(bundle.size)}</span>
                    </>
                )}
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </button>
        </li>
    );
};

/**
 * A badge as a tile: its picture large enough to know it by, its code under it, and a mark at its
 * corner when something is to be said of it. Badges are told apart by sight, so they are a wall of
 * tiles rather than rows.
 */
const BadgeTile = ({ bundle, pending, onOpen }: { bundle: AssetBundle; pending: AssetSyncPending | undefined; onOpen: () => void }) => (
    <li>
        <button
            type="button"
            onClick={onOpen}
            title={bundle.error ?? bundle.name}
            className={cx(
                'flex h-full w-full flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-colors hover:bg-subtle',
                bundle.error ? 'border-bad-line bg-bad-soft/50' : 'border-transparent hover:border-line',
            )}
        >
            <BundleIcon kind={bundle.kind} name={bundle.name} className="size-12" />
            <span className={cx('w-full truncate font-mono text-xs', !bundle.used && 'text-muted')}>{bundle.name}</span>
            <span className="flex flex-wrap justify-center gap-1 empty:hidden"><BundleTags bundle={bundle} pending={pending} /></span>
        </button>
    </li>
);

/**
 * Every bundle of one kind (or, for a kind kept as plain files, every badge or picture), a page at
 * a time: found by name or id on the server and narrowed to the failed or unused ones; each says
 * when Habbo has a newer revision of it. A bundle opens to its files, or, with `onOpen`, to what
 * the kind's own tab opens for it (a pet's editor). Badges are shown as tiles (`BadgeTile`); every
 * other kind as rows.
 */
export const BundleList = ({ kind, canManage, onOpen }: { kind: BundleKind; canManage: boolean; onOpen?: (bundle: AssetBundle) => void }) => {
    const [ params ] = useSearchParams();
    // A check's link opens the list narrowed as it says.
    const [ filter, setFilter ] = useState<BundleStatus>(() => STATUSES.find(x => x.value === params.get('status'))?.value ?? 'all');
    const [ text, setText ] = useState('');
    const q = useDeferredValue(text.trim());
    const [ page, setPage ] = useState(0);
    const [ shown, setShown ] = useState<{ kind: BundleKind; name: string } | null>(null);
    const open = onOpen ?? ((bundle: AssetBundle) => setShown({ kind: bundle.kind, name: bundle.name }));
    const { data, error, isFetching } = useBundles(kind, q, filter, page);
    const { data: preview } = useSyncPreview();
    const pending = new Map((preview?.kinds.find(x => x.kind === kind)?.items ?? []).map(x => [ x.name, x ]));
    const pageSize = data?.pageSize ?? 60;
    const noun = bundleNoun(kind);
    const showsFile = SHOWS_FILE.has(kind);

    return (
        <section className="card overflow-clip">
            <ListToolbar
                watch={[ kind, filter, q, page ]}
                page={{ offset: page * pageSize, limit: pageSize, total: data?.total, onChange: offset => setPage(Math.round(offset / pageSize)) }}
            >
                <SearchInput
                    value={text}
                    onValueChange={(value) => {
                        setText(value);
                        setPage(0);
                    }}
                    placeholder={kind === 'badge' ? 'Find by code' : kind === 'furniture' ? 'Find by name' : 'Find by name or id'}
                    className="w-full sm:w-56"
                />
                <Select
                    aria-label="Status"
                    value={filter}
                    onChange={(event) => {
                        setFilter(event.target.value as BundleStatus);
                        setPage(0);
                    }}
                    className="w-full sm:w-36"
                >
                    {STATUSES.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                </Select>
            </ListToolbar>

            {error && <div className="p-4"><ErrorNotice error={error} /></div>}
            {!data && !error && <Loading />}
            {data && data.items.length === 0 && (
                <EmptyState>
                    {q ? `No ${noun} matches "${q}".` : filter === 'all' ? `There are no ${noun}s yet. A sync from Habbo takes them, or upload your own.` : `No ${filter} ${noun}s.`}
                </EmptyState>
            )}
            {data && data.items.length > 0 && kind === 'badge' && (
                <ul className={cx('grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1 p-3 transition-opacity', isFetching && 'opacity-70')}>
                    {data.items.map(bundle => <BadgeTile key={bundle.name} bundle={bundle} pending={pending.get(bundle.name)} onOpen={() => open(bundle)} />)}
                </ul>
            )}
            {data && data.items.length > 0 && kind !== 'badge' && (
                <>
                    <div className="hidden items-center gap-3 border-b border-line px-4 py-2 text-xs font-medium text-muted md:flex">
                        <span className="w-10 shrink-0" />
                        <span className="flex-1">{isBundleKind(kind) ? 'Bundle' : 'File'}</span>
                        {showsFile && (
                            <>
                                <span className="w-24 shrink-0 text-right">Revision</span>
                                <span className="w-20 shrink-0 text-right">Size</span>
                            </>
                        )}
                        <span className="w-4 shrink-0" />
                    </div>
                    <ul className={cx('divide-y divide-line transition-opacity', isFetching && 'opacity-70')}>
                        {data.items.map(bundle => (
                            <BundleRow key={`${bundle.kind}/${bundle.name}`} bundle={bundle} pending={pending.get(bundle.name)} showsFile={showsFile} onOpen={() => open(bundle)} />
                        ))}
                    </ul>
                </>
            )}

            {!onOpen && <BundleDetail bundle={shown} canManage={canManage} onClose={() => setShown(null)} />}
        </section>
    );
};
