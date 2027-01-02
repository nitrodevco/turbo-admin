import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { BUNDLE_KINDS, GAMEDATA_FILE_NAMES, type GamedataFileKind } from '#/api/bundles';
import { catalogCalls, useCatalogTree } from '#/api/catalog';
import type { ImportBundle, ImportChatStyles, ImportFile } from '#/api/import';
import { previewRewardTrackImport } from '#/api/rewardTracks';
import { Badge, Checkbox, ErrorNotice, IconButton, Input, Labeled, Loading, Segmented, Select, TextButton, WarningNotice } from '#/components/ui';
import { formatBytes } from '#/lib/format';
import { BADGES, CATALOGUE, pathIn } from '#/lib/importTo';
import { plural } from '#/lib/plural';
import { removedBy } from '#/pages/catalog/capture';
import { CapturePlan, CaptureSwitches } from '#/pages/catalog/CapturePlan';
import { AddToCatalog } from '#/pages/gamedata/AddToCatalog';
import { changesOf } from '#/pages/gamedata/chatStyleChanges';
import { configJson, useConfigHandoff } from '#/pages/gamedata/configHandoff';
import { FurnitureDraftForm } from '#/pages/gamedata/FurnitureDraftForm';
import { NOT_TAKEN } from '#/pages/gamedata/notTaken';
import { ReviewItem } from '#/pages/gamedata/parts';
import { usePackPlan } from '#/pages/packs/packDraft';
import { PackPlan } from '#/pages/packs/PackPlan';
import { PackReport } from '#/pages/packs/PackReport';
import { TrackPicks, TrackPlan } from '#/pages/reward-tracks/TrackPlan';

import type { ClothingForm as Form } from './clothing';
import { ClothingForm } from './ClothingForm';
import { type ClothingGroup, type ImportItem, isIdle, waitsFor } from './items';
import { usePlanStatus } from './planStatus';
import type { CaptureTrack } from './recognise';
import { RoomBody } from './RoomBody';

export interface CardProps {
    item: ImportItem;
    disabled: boolean;
    onChange: (change: Partial<ImportItem>) => void;
    onRename: (name: string) => void;
    onRemove: () => void;
}

const KINDS = { pack: 'content pack', room: 'room', bubbles: 'chat bubbles', catalog: 'Habbo catalog capture', tracks: 'reward track capture' };

/** What a file is, in a few words. */
const whatIs = ({ found }: ImportItem) => {
    switch (found?.type) {
        case 'bundle':
            return `${BUNDLE_KINDS.find(x => x.value === found.bundle.kind)?.one ?? found.bundle.kind} bundle`;
        case 'file':
            return found.file.isPicture ? `picture${found.file.width ? `, ${found.file.width} × ${found.file.height}` : ''}` : 'sound';
        case 'gamedata':
            return GAMEDATA_FILE_NAMES[found.gamedata];
        default:
            return found && KINDS[found.type];
    }
};

/** What installing a file does to the hotel, as a badge. */
const State = ({ item }: { item: ImportItem }) => {
    const { found } = item;
    const held = found?.type === 'bundle'
        ? found.bundle
        : found?.type === 'file'
            ? found.file
            : found?.type === 'bubbles' ? { isHabbo: false, inHotel: found.bubbles.added < found.bubbles.styles } : null;

    if (item.reading || item.done !== null)
        return null;

    if (item.error || found?.type === 'gamedata')
        return <Badge tone="red">{found && found.type !== 'gamedata' ? 'failed' : 'not taken'}</Badge>;

    if (isIdle(item))
        return <Badge>unchanged</Badge>;

    if (held?.isHabbo)
        return <Badge tone="amber">Habbo's</Badge>;

    return held && <Badge tone={held.inHotel ? 'amber' : 'green'}>{held.inHotel ? 'updated' : 'new'}</Badge>;
};

/** A dropped file's line: its name, what it is, and what became of it. */
const FileLine = ({ item, disabled, onRemove }: { item: ImportItem; disabled: boolean; onRemove: () => void }) => (
    <div className="flex items-start gap-2">
        <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 truncate font-mono text-ui font-medium" title={item.file.name}>{item.file.name}</span>
            <State item={item} />
            <span className="text-xs text-muted">{[ whatIs(item), formatBytes(item.file.size) ].filter(Boolean).join(' · ')}</span>
            {item.reading && <span className="inline-flex items-center gap-1.5 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" /> Reading what it is</span>}
            {item.done !== null && <span className="inline-flex basis-full items-center gap-1.5 text-xs text-good"><CheckCircle2 className="size-3.5 shrink-0" /> {item.done}</span>}
        </div>
        <IconButton small label="Take it off the list" icon={<X />} disabled={disabled} onClick={onRemove} />
    </div>
);

/** Another name to keep a file as, read again once it is typed. */
const NameField = ({ label, hint, value, onRename, disabled }: { label: string; hint?: string; value: string; onRename: (name: string) => void; disabled: boolean }) => {
    const [ text, setText ] = useState(value);
    const commit = () => {
        const name = text.trim();

        if (name && name !== value)
            onRename(name);
    };

    return (
        <Labeled label={label} hint={hint}>
            <Input
                value={text}
                onChange={event => setText(event.target.value)}
                onBlur={commit}
                onKeyDown={(event) => {
                    if (event.key === 'Enter')
                        commit();
                }}
                spellCheck={false}
                autoComplete="off"
                disabled={disabled}
                className="w-full max-w-lg font-mono"
            />
        </Labeled>
    );
};

const ReplaceHabbo = ({ item, onChange, disabled }: Pick<CardProps, 'item' | 'onChange' | 'disabled'>) => (
    <Checkbox label="Replace Habbo's" hint="Habbo's file of the name goes, and a sync from Habbo leaves this one alone." checked={item.replaceHabbo} onChange={replaceHabbo => onChange({ replaceHabbo })} disabled={disabled} />
);

const partsOf = (parts: { type: string; number: number }[]) => parts.map(x => `${x.type} ${x.number}`).join(', ');

/** A newer file of clothing the hotel has: its pieces stay, drawn by the new pictures. */
const KnownClothing = ({ item, bundle, onChange, disabled }: Pick<CardProps, 'item' | 'onChange' | 'disabled'> & { bundle: NonNullable<ImportBundle['clothing']> }) => {
    const fresh = bundle.parts.filter(x => x.isNew);

    return (
        <>
            <p className="text-xs text-muted">{`Its pictures are replaced, and the ${plural(bundle.pieces.length, 'piece')} drawn from it ${bundle.pieces.length === 1 ? 'stays' : 'stay'} as ${bundle.pieces.length === 1 ? 'it is' : 'they are'}.`}</p>
            {bundle.lost.length > 0 && <WarningNotice>{`It no longer draws ${partsOf(bundle.lost)}, which a piece names: that much of it is not drawn.`}</WarningNotice>}
            {fresh.length > 0 && (
                <Labeled label="Its new parts" hint={partsOf(fresh)}>
                    <Select value={item.addTo ?? ''} onChange={event => onChange({ addTo: event.target.value ? Number(event.target.value) : null })} disabled={disabled} className="w-64">
                        <option value="">Leave them unused</option>
                        {bundle.pieces.map(id => <option key={id} value={id}>{`Add to the piece ${id}`}</option>)}
                    </Select>
                </Labeled>
            )}
        </>
    );
};

/** The name a bundle is kept under, and whether it may go over Habbo's. */
const BundleName = ({ item, bundle, onChange, onRename, disabled }: Omit<CardProps, 'onRemove'> & { bundle: ImportBundle }) => (
    <>
        <NameField key={bundle.name} label="Kept as" value={bundle.name} onRename={onRename} disabled={disabled || item.kept} />
        {bundle.isHabbo && !bundle.isUnchanged && !item.kept && <ReplaceHabbo item={item} onChange={onChange} disabled={disabled} />}
    </>
);

const BundleBody = ({ bundle, ...card }: Omit<CardProps, 'onRemove'> & { bundle: ImportBundle }) => {
    const { item, onChange, disabled } = card;
    const draft = bundle.furniture;
    const furniture = item.furniture;

    return (
        <>
            <BundleName bundle={bundle} {...card} />
            {bundle.problem && <WarningNotice>{bundle.problem}</WarningNotice>}
            {bundle.clothing?.parts.length === 0 && <WarningNotice>It has no parts an avatar can wear: it can be kept, and no piece can be made of it.</WarningNotice>}
            {bundle.clothing && bundle.clothing.parts.length > 0 && <KnownClothing item={item} bundle={bundle.clothing} onChange={onChange} disabled={disabled} />}
            {draft && furniture && !item.made && (
                <>
                    <Checkbox
                        label={draft.existing.length > 0 ? 'Make another furni of it' : 'Make the furni'}
                        hint={draft.existing.length > 0 ? `Left out, ${draft.existing.map(x => x.className).join(', ')} ${draft.existing.length === 1 ? 'is' : 'are'} drawn by the new file.` : 'Left out, the file is kept and no furni uses it yet.'}
                        checked={furniture.make}
                        onChange={make => onChange({ furniture: { ...furniture, make } })}
                        disabled={disabled}
                    />
                    {furniture.make && <FurnitureDraftForm draft={draft} form={furniture.form} onChange={form => onChange({ furniture: { ...furniture, form } })} />}
                </>
            )}
        </>
    );
};

/** Where a picture goes, as staff think of it; any other path of the client's image library is typed. */
const USES = [
    { value: 'badge', label: 'Badge', folder: BADGES },
    { value: 'catalog', label: 'Catalog picture', folder: CATALOGUE },
    { value: 'other', label: 'Another place', folder: 'c_images/' },
];

const placeOf = (path: string | null) => (path === null ? '' : USES.find(x => x.value !== 'other' && path.startsWith(x.folder) && !path.slice(x.folder.length).includes('/'))?.value ?? 'other');

const Picture = ({ file }: { file: File }) => {
    const url = useMemo(() => URL.createObjectURL(file), [ file ]);

    useEffect(() => () => URL.revokeObjectURL(url), [ url ]);

    return <img src={url} alt="" className="max-h-32 max-w-full self-start rounded-lg border border-line bg-canvas object-contain [image-rendering:pixelated]" />;
};

const FileBody = ({ item, file, onChange, onRename, disabled }: Omit<CardProps, 'onRemove'> & { file: ImportFile }) => {
    const place = (value: string) => onRename(pathIn(USES.find(x => x.value === value)!.folder, item.file.name));

    return (
        <>
            {file.isPicture && <Picture file={item.file} />}
            {file.isPicture && (
                <Labeled label="Used as" group>
                    <Segmented label="Used as" value={placeOf(file.path)} onChange={place} options={USES} disabled={disabled} />
                </Labeled>
            )}
            {file.path !== null && (
                <NameField key={file.path} label="Kept as" hint={file.isPicture ? 'Its path in the asset folder. A badge\'s name is its code.' : 'The client asks for sounds/sound_machine_sample_<number>.mp3.'} value={file.path} onRename={onRename} disabled={disabled} />
            )}
            {file.problem && <WarningNotice>{file.problem}</WarningNotice>}
            {file.isHabbo && !file.isUnchanged && <ReplaceHabbo item={item} onChange={onChange} disabled={disabled} />}
        </>
    );
};

/** The chat bubbles' library: the looks it brings. Who may speak with a bubble the hotel has stays as it is. */
const BubblesBody = ({ bubbles }: { bubbles: ImportChatStyles }) => (
    <>
        <p className="text-xs text-muted">{`${plural(bubbles.styles, 'chat bubble')}: ${bubbles.added.toLocaleString()} new and ${bubbles.updated.toLocaleString()} drawn otherwise. Who may speak with the ones the hotel has stays as it is. Players see them once they are published.`}</p>
        {bubbles.items.length > 0 && (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                {bubbles.items.map(x => (
                    <ReviewItem key={x.clientStyleId} action={x.action} name={x.assetId} kind={`#${x.clientStyleId}`}>
                        {x.changes.length > 0 && <span className="text-xs text-muted">{changesOf(x.changes)}</span>}
                    </ReviewItem>
                ))}
            </ul>
        )}
    </>
);

const PackBody = ({ item, onChange, disabled }: Pick<CardProps, 'item' | 'onChange' | 'disabled'>) => {
    const { planned, ready } = usePackPlan(`import-${item.id}`, item.file, item.pack);

    usePlanStatus({ ready, deletes: item.pack.prune ? `Catalog pages ${planned.data?.name ?? 'the pack'} gave before and no longer has are deleted.` : undefined }, onChange);

    return (
        <>
            {planned.data?.name && <p className="text-sm font-medium">{`${planned.data.name} ${planned.data.version}`}{planned.data.replaces && <span className="ml-2 text-xs font-normal text-muted">{`updates ${planned.data.replaces}`}</span>}</p>}
            <PackPlan planned={planned} draft={item.pack} onChange={pack => onChange({ pack })} disabled={disabled} />
        </>
    );
};

const CatalogBody = ({ item, capture, onChange, disabled }: Pick<CardProps, 'item' | 'onChange' | 'disabled'> & { capture: object }) => {
    const { removeUnknownPages, addMissingCurrencies, publish } = item.capture;
    const tree = useCatalogTree();
    // Whether it goes live changes nothing in the plan.
    const planned = useQuery({
        queryKey: [ 'import', 'catalog', item.id, removeUnknownPages, addMissingCurrencies ],
        queryFn: () => catalogCalls.previewImport({ capture, removeUnknownPages, addMissingCurrencies, publish }),
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
    });
    const removed = planned.data && removedBy(planned.data);

    usePlanStatus({
        ready: !!planned.data && !planned.isFetching && !!tree.data?.canManage,
        idle: planned.data?.changes === false,
        deletes: removed && removed.offers + removed.pages > 0 ? `${plural(removed.offers, 'offer')} and ${plural(removed.pages, 'page')} the capture does not have are deleted; the catalog is backed up first.` : undefined,
    }, onChange);

    return (
        <>
            <fieldset disabled={disabled} className="flex flex-col gap-4">
                <CaptureSwitches options={item.capture} onChange={next => onChange({ capture: next })} canAddCurrencies={tree.data?.canAddCurrencies ?? false} />
            </fieldset>
            {(planned.error ?? tree.error) && <ErrorNotice error={planned.error ?? tree.error} />}
            {tree.data && !tree.data.canManage && <WarningNotice>You can't change the catalog.</WarningNotice>}
            {planned.isPending && <Loading />}
            {planned.data && <CapturePlan data={planned.data} canManage={tree.data?.canManage ?? false} />}
        </>
    );
};

const TracksBody = ({ item, capture, onChange, disabled }: Pick<CardProps, 'item' | 'onChange' | 'disabled'> & { capture: { tracks: CaptureTrack[] } }) => {
    const navigate = useNavigate();
    const only = capture.tracks.map(x => String(x.id ?? '')).filter(x => !item.skipped.has(x));
    const planned = useQuery({
        queryKey: [ 'import', 'tracks', item.id, only ],
        queryFn: () => previewRewardTrackImport({ capture, only: item.skipped.size > 0 ? only : null }),
        enabled: only.length > 0,
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
    });

    usePlanStatus({ ready: only.length > 0 && !!planned.data && !planned.isFetching, idle: planned.data?.changes === false }, onChange);

    const toggle = (id: string, on: boolean) => {
        const skipped = new Set(item.skipped);

        if (on)
            skipped.delete(id);
        else
            skipped.add(id);

        onChange({ skipped });
    };

    return (
        <>
            <fieldset disabled={disabled} className="flex flex-col gap-2">
                <TrackPicks tracks={capture.tracks} skipped={item.skipped} onToggle={toggle} />
            </fieldset>
            {planned.error && <ErrorNotice error={planned.error} />}
            {planned.isFetching && <Loading />}
            {planned.data && <TrackPlan data={planned.data} onOpen={id => void navigate(`/rewards/tracks/${id}`)} />}
        </>
    );
};

const GamedataBody = ({ gamedata, file }: { gamedata: GamedataFileKind; file: File }) => {
    const giveConfig = useConfigHandoff(state => state.give);
    const navigate = useNavigate();
    const review = async () => {
        giveConfig(configJson(await file.text()));
        await navigate('/gamedata/variables');
    };

    return (
        <p className="text-xs text-muted">
            {NOT_TAKEN[gamedata]}
            {gamedata === 'variables' && <TextButton inline className="ml-2" onClick={() => void review()}>Review the import</TextButton>}
        </p>
    );
};

const Body = (card: Omit<CardProps, 'onRemove'>): ReactNode => {
    const found = card.item.found;

    switch (found?.type) {
        case 'bundle':
            return <BundleBody bundle={found.bundle} {...card} />;
        case 'file':
            return <FileBody file={found.file} {...card} />;
        case 'bubbles':
            return <BubblesBody bubbles={found.bubbles} />;
        case 'pack':
            return <PackBody {...card} />;
        case 'room':
            return <RoomBody copy={found.copy} {...card} />;
        case 'catalog':
            return <CatalogBody capture={found.capture} {...card} />;
        case 'tracks':
            return <TracksBody capture={found.capture} {...card} />;
        case 'gamedata':
            return <GamedataBody gamedata={found.gamedata} file={card.item.file} />;
        default:
            return null;
    }
};

const Waiting = ({ why }: { why: string | null }) => why && <p className="flex items-center gap-1.5 text-xs text-warn"><AlertTriangle className="size-3.5 shrink-0" /> {why}</p>;

/** A dropped file: what it is, what it would do, and what staff choose about it. */
export const ImportCard = ({ onRemove, ...card }: CardProps) => {
    const { item, disabled } = card;

    return (
        <li className="card flex min-w-0 flex-col gap-4 p-4">
            <FileLine item={item} disabled={disabled} onRemove={onRemove} />
            {item.error !== null && <ErrorNotice error={item.error} />}
            {item.done === null && !item.reading && !isIdle(item) && <Waiting why={waitsFor(item)} />}
            {item.done === null && <Body {...card} />}
            {item.report && <PackReport report={item.report} empty="It brought nothing." />}
            {item.built && <p className="text-xs"><Link to={`/rooms/${item.built.roomId}`} className="font-medium text-accent hover:underline">Open the room</Link></p>}
            {item.made && (
                <>
                    <p className="text-xs">
                        {`Made ${item.made.definition.className}${item.made.ids.length > 1 ? ` and ${plural(item.made.ids.length - 1, 'colour')} of it` : ''}. `}
                        <Link to={`/gamedata/library/furniture?id=${item.made.ids[0]}`} className="font-medium text-accent hover:underline">Open it</Link>
                    </p>
                    <AddToCatalog made={item.made} />
                </>
            )}
        </li>
    );
};

/** A clothing file nobody can wear yet, or the men's and women's of one piece, with the piece to make of it. */
export const ClothingCard = ({ group, form, problem, folded, offered, disabled, onForm, onChange, onRename, onRemove }: {
    group: ClothingGroup;
    form: Form;
    problem: string | null;
    folded: boolean;
    offered: { item: number; name: string }[];
    disabled: boolean;
    onForm: (form: Form) => void;
    onChange: (item: ImportItem, change: Partial<ImportItem>) => void;
    onRename: (item: ImportItem, name: string) => void;
    onRemove: (item: ImportItem) => void;
}) => {
    const done = group.items.every(x => x.done !== null);

    return (
        <li className="card flex min-w-0 flex-col gap-4 p-4">
            {group.items.map(item => (
                <div key={item.id} className="flex flex-col gap-3">
                    <FileLine item={item} disabled={disabled} onRemove={() => onRemove(item)} />
                    {item.error !== null && <ErrorNotice error={item.error} />}
                    {!done && item.found?.type === 'bundle' && (
                        <BundleName item={item} bundle={item.found.bundle} onChange={change => onChange(item, change)} onRename={name => onRename(item, name)} disabled={disabled} />
                    )}
                    {!done && <Waiting why={waitsFor(item)} />}
                </div>
            ))}
            {!done && (
                <fieldset disabled={disabled} className="min-w-0">
                    <ClothingForm bundles={group.bundles} form={form} onChange={onForm} offered={offered} folded={folded} skippable />
                </fieldset>
            )}
            {!done && <Waiting why={problem} />}
        </li>
    );
};
