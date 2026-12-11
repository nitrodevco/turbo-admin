import { ArrowLeft, Download, LayoutGrid, Plus, Save, Trash2, Upload } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { downloadRoomModels, importRoomModels, readRoomModelFile, roomModelCalls, type RoomModelDetail, type RoomModelImportResult, type RoomModelInput, type RoomModelKind, useRoomModel, useRoomModelEdit, useRoomModels } from '#/api/roomModels';
import { ask } from '#/components/confirm';
import { ListToolbar } from '#/components/ListToolbar';
import { SearchInput } from '#/components/SearchInput';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, Checkbox, CountInput, EmptyState, ErrorNotice, Field, FileButton, Labeled, Loading, PageBody, PageHeader, Panel, Segmented, Select, SuccessNotice, Switch, Textarea, WarningNotice } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { cx, rowFill } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';
import { pageOf } from '#/lib/sort';

import { doorIsOnATile, type Plan, readPlan } from './roomModelPlan';

const KINDS: { value: RoomModelKind; label: string }[] = [
    { value: 'stock', label: 'Hotel' },
    { value: 'own', label: 'Rooms\' own' },
    { value: 'all', label: 'All' },
];

const kindOf = (value: string | null): RoomModelKind => (KINDS.some(x => x.value === value) ? (value as RoomModelKind) : 'stock');

/** The way an avatar faces as it comes in, as the room numbers it. */
const ROTATIONS = [ 'North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west' ];

const inputOf = (detail: RoomModelDetail | null): RoomModelInput => ({
    name: detail?.item.name ?? '',
    model: detail?.model ?? '',
    doorX: detail?.item.doorX ?? 0,
    doorY: detail?.item.doorY ?? 0,
    doorRotation: detail?.item.doorRotation ?? 2,
    enabled: detail?.item.enabled ?? true,
});

/**
 * The plan from above, a square a tile: the higher the tile the stronger its colour, the door
 * ringed, and a character that is no height in red. Clicking a tile puts the door on it.
 */
const PlanView = ({ plan, doorX, doorY, onPick }: { plan: Plan; doorX: number; doorY: number; onPick?: (x: number, y: number) => void }) => (
    <div className="max-h-96 overflow-auto rounded-lg border border-line bg-canvas p-2">
        <div role="img" aria-label={`The floor plan, ${plan.width} by ${plan.height}`} className="grid w-max gap-px" style={{ gridTemplateColumns: `repeat(${plan.width}, 0.75rem)` }}>
            {plan.rows.flatMap((row, y) => row.map((tile, x) => {
                const door = x === doorX && y === doorY;
                const look = cx(
                    'size-3 rounded-[2px]',
                    tile.unknown && 'bg-bad',
                    tile.height !== null && 'bg-accent-solid',
                    door && 'outline-2 outline-offset-1 outline-ink',
                    tile.height !== null && onPick && 'cursor-pointer hover:outline-2 hover:outline-accent',
                );
                const style = tile.height === null ? undefined : { opacity: 0.35 + 0.65 * (plan.highest === 0 ? 0 : tile.height / plan.highest) };
                const title = tile.height === null ? undefined : `${x}, ${y} · height ${tile.height}${door ? ' · door' : ''}`;

                return tile.height !== null && onPick
                    ? <button key={`${x}-${y}`} type="button" title={title} aria-label={`Put the door at ${x}, ${y}`} onClick={() => onPick(x, y)} className={look} style={style} />
                    : <span key={`${x}-${y}`} title={title} className={look} style={style} />;
            }))}
        </div>
    </div>
);

/** One model's fields: its name, its heightmap with the plan it draws, where people come in, and whether rooms may be created on it. */
const ModelEditor = ({ detail, canManage, onSaved, onDeleted }: { detail: RoomModelDetail | null; canManage: boolean; onSaved: (id: number) => void; onDeleted: () => void }) => {
    const [ draft, setDraft ] = useState(() => inputOf(detail));
    const save = useRoomModelEdit(detail ? (input: RoomModelInput) => roomModelCalls.update(detail.item.id, input) : roomModelCalls.create);
    const remove = useRoomModelEdit(roomModelCalls.delete);
    const plan = useMemo(() => readPlan(draft.model), [ draft.model ]);
    const item = detail?.item;
    // A room's own floor plan is drawn in that room, whose editor moves what stands on it.
    const editable = canManage && !item?.custom;
    const doorOk = doorIsOnATile(plan, draft.doorX, draft.doorY);
    const set = <K extends keyof RoomModelInput>(key: K, value: RoomModelInput[K]) => setDraft({ ...draft, [key]: value });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        save.mutate([ draft ], {
            onSuccess: (saved) => {
                toast(detail ? `Saved ${saved.item.name}.` : `Added ${saved.item.name}.`);
                onSaved(saved.item.id);
            },
        });
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-3 p-4">
            {item?.error && <WarningNotice>The hotel leaves this model out, and rooms on it don't open: {item.error}.</WarningNotice>}
            {item?.custom && <p className="text-sm text-muted">This is the floor plan a room drew for itself. Change it in the room, with the floor plan editor; it can be deleted here once no room is on it.</p>}
            <Field
                label="Name"
                name="room-model-name"
                value={draft.name}
                onChange={event => set('name', event.target.value)}
                placeholder="e.g. model_a"
                hint="What the client asks for when a room is created on it. No spaces."
                required
                maxLength={100}
                spellCheck={false}
                disabled={!editable}
                className="font-mono"
            />
            <Labeled label="Heightmap" hint="One row a line: x for no tile, 0 to 9 then a to z for a tile's height.">
                <Textarea value={draft.model} onChange={event => set('model', event.target.value)} rows={Math.min(20, Math.max(6, plan.height + 1))} required spellCheck={false} wrap="off" disabled={!editable} className="font-mono leading-tight" />
            </Labeled>
            {plan.height > 0 && (
                <Labeled label={`Plan · ${plan.width} × ${plan.height} · ${plural(plan.tiles, 'tile')}`} hint={editable ? 'Click a tile to put the door on it.' : undefined}>
                    <PlanView plan={plan} doorX={draft.doorX} doorY={draft.doorY} onPick={editable ? (x, y) => setDraft({ ...draft, doorX: x, doorY: y }) : undefined} />
                </Labeled>
            )}
            {plan.unknown > 0 && <WarningNotice>{plural(plan.unknown, 'character')} in the heightmap {plan.unknown === 1 ? 'is' : 'are'} no height (shown in red), so it can't be saved.</WarningNotice>}
            <div className="flex flex-wrap items-end gap-3">
                <Labeled label="Door X"><CountInput label="Door X" value={draft.doorX} onChange={value => set('doorX', value)} min={0} disabled={!editable} /></Labeled>
                <Labeled label="Door Y"><CountInput label="Door Y" value={draft.doorY} onChange={value => set('doorY', value)} min={0} disabled={!editable} /></Labeled>
                <Labeled label="Facing">
                    <Select value={draft.doorRotation} onChange={event => set('doorRotation', Number(event.target.value))} disabled={!editable}>
                        {ROTATIONS.map((label, value) => <option key={label} value={value}>{label}</option>)}
                    </Select>
                </Labeled>
            </div>
            {plan.height > 0 && !doorOk && <WarningNotice>The door is at {draft.doorX}, {draft.doorY}, which is no tile of the plan.</WarningNotice>}
            <Switch label="Offered to players" hint="Off: nobody can create a room on it. Rooms already on it stay as they are." checked={draft.enabled} onChange={value => set('enabled', value)} disabled={!editable} />
            {item && item.rooms > 0 && editable && (
                <p className="text-xs text-muted">{plural(item.rooms, 'room')} {item.rooms === 1 ? 'is' : 'are'} built on it. A room that is open now keeps the plan it opened with, and takes a change the next time it loads.</p>
            )}
            {(save.error ?? remove.error) && <ErrorNotice error={save.error ?? remove.error} />}
            {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                    {editable && <Button type="submit" icon={<Save />} disabled={save.isPending || plan.unknown > 0 || !doorOk}>{detail ? 'Save model' : 'Add model'}</Button>}
                    {item && item.rooms > 0 && <span className="ml-auto text-xs text-muted">{plural(item.rooms, 'room')} on it, so it can't be deleted.</span>}
                    {item && (
                        <Button
                            variant="danger-ghost"
                            icon={<Trash2 />}
                            className={item.rooms === 0 ? 'ml-auto' : undefined}
                            disabled={remove.isPending || item.rooms > 0}
                            onClick={() => ask({ title: `Delete ${item.name}?`, confirm: 'Delete' }, () => remove.mutate([ item.id ], {
                                onSuccess: () => {
                                    toast(`Deleted ${item.name}.`);
                                    onDeleted();
                                },
                            }))}
                        >
                            Delete
                        </Button>
                    )}
                </div>
            )}
        </form>
    );
};

/**
 * A chosen file on its way in: how many models it holds, whether they replace the ones the hotel
 * has by the same name, and afterwards what came of it, with each model that was refused and why.
 */
const ImportPanel = ({ file, onClose }: { file: { name: string; models: RoomModelInput[] }; onClose: () => void }) => {
    const [ overwrite, setOverwrite ] = useState(false);
    const [ result, setResult ] = useState<RoomModelImportResult | null>(null);
    const run = useRoomModelEdit(importRoomModels);

    return (
        <Panel title="Import room models" description={`${file.name} · ${plural(file.models.length, 'model')}`}>
            <div className="flex flex-col gap-3 p-4">
                {!result && (
                    <>
                        <Checkbox
                            label="Replace the ones this hotel has"
                            hint="A model whose name the hotel has already takes the file's heightmap and door. Unticked, it is left as it is and only new names are added."
                            checked={overwrite}
                            onChange={setOverwrite}
                            disabled={run.isPending}
                        />
                        {run.error && <ErrorNotice error={run.error} />}
                        <div className="flex flex-wrap gap-2">
                            <Button icon={<Upload />} disabled={run.isPending} onClick={() => run.mutate([ file.models, overwrite ], { onSuccess: setResult })}>Import</Button>
                            <Button variant="ghost" disabled={run.isPending} onClick={onClose}>Cancel</Button>
                        </div>
                    </>
                )}
                {result && (
                    <>
                        <SuccessNotice>{plural(result.added, 'model')} added, {result.updated.toLocaleString()} replaced, {result.skipped.toLocaleString()} left as {result.skipped === 1 ? 'it was' : 'they were'}.</SuccessNotice>
                        {result.refused.length > 0 && (
                            <WarningNotice>
                                {plural(result.refused.length, 'model')} left out:
                                <ul className="mt-1 list-disc pl-4">
                                    {result.refused.map((x, index) => <li key={index}><span className="font-mono">{x.name || '(no name)'}</span>: {x.reason}</li>)}
                                </ul>
                            </WarningNotice>
                        )}
                        <div><Button variant="secondary" onClick={onClose}>Done</Button></div>
                    </>
                )}
            </div>
        </Panel>
    );
};

/**
 * The room models: the floor plans rooms are built on. The hotel's are the ones players pick from
 * when they create a room; a room that drew its own floor plan has one to itself, listed under
 * Rooms' own, beside the rooms built on them. Export saves the hotel's models as one file, and Import takes such a file in. The
 * list, its search and the open model live in the address. Below the wide layout
 * the list and the model take turns: picking one shows it alone, with a way back.
 */
export const RoomModelsPage = () => {
    const tabs = useHubTabs('rooms');
    const [ params, setParams ] = useSearchParams();
    const text = params.get('q') ?? '';
    const kind = kindOf(params.get('kind'));
    const page = pageOf(params);
    const opened = params.get('model');
    const selected = opened === 'new' ? 'new' : Number(opened) || null;
    const [ draft, setDraft ] = useState(text);
    const typed = useDebounced(draft);
    const models = useRoomModels(text, kind, page, null);
    const model = useRoomModel(typeof selected === 'number' ? selected : null);
    const canManage = models.data?.canManage ?? false;
    const editor = useRef<HTMLDivElement>(null);
    const [ importing, setImporting ] = useState<{ name: string; models: RoomModelInput[] } | null>(null);

    const chooseFile = async (file: File) => {
        try {
            setImporting({ name: file.name, models: readRoomModelFile(await file.text()) });
        } catch (error) {
            toastError(error);
        }
    };

    const exportAll = async () => {
        try {
            toast(`Exported ${plural(await downloadRoomModels(), 'model')}.`);
        } catch (error) {
            toastError(error);
        }
    };

    const go = (next: { q?: string; kind?: RoomModelKind; page?: number; model?: number | 'new' | null }) => {
        const model = next.model === undefined ? selected : next.model;

        setParams({ q: next.q ?? text, kind: next.kind ?? kind, page: String(next.page ?? page), ...(model === null ? {} : { model: String(model) }) }, { replace: next.q !== undefined });
    };

    // What was typed becomes the search once the typing rests.
    useEffect(() => {
        if (typed.trim() !== text)
            go({ q: typed.trim(), page: 1 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ typed ]);

    // The page scrolls inside the shell: a model picked far down the list is brought to its top.
    useEffect(() => {
        if (selected !== null && !window.matchMedia('(min-width: 64rem)').matches)
            editor.current?.scrollIntoView({ block: 'start' });
    }, [ selected ]);

    const pageSize = models.data?.pageSize ?? 1;

    return (
        <>
            <PageHeader title="Room models" tabs={tabs} />
            <PageBody>
                <div className="flex flex-col gap-4 lg:gap-6">
                    {importing && <ImportPanel key={importing.name + importing.models.length} file={importing} onClose={() => setImporting(null)} />}
                    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6">
                        <Panel className={cx('overflow-clip', selected !== null && 'max-lg:hidden')}>
                            <ListToolbar
                                watch={[ text, kind, page ]}
                                page={{ offset: (page - 1) * pageSize, limit: pageSize, total: models.data?.total, onChange: offset => go({ page: Math.floor(offset / pageSize) + 1 }) }}
                            >
                                <SearchInput value={draft} onValueChange={setDraft} placeholder="Model name" aria-label="Search room models" className="min-w-40 flex-1" />
                                <Segmented label="Which models" value={kind} onChange={value => go({ kind: kindOf(value), page: 1 })} options={KINDS} />
                                {canManage && <Button icon={<Plus />} onClick={() => go({ model: 'new' })}>New model</Button>}
                                <Button variant="secondary" icon={<Download />} title="Save the hotel's models as a JSON file" onClick={() => void exportAll()}>Export</Button>
                                {canManage && <FileButton accept="application/json,.json" icon={<Upload />} title="Take in a file this page exported" onFile={file => void chooseFile(file)}>Import</FileButton>}
                            </ListToolbar>
                            {models.error && <div className="p-4"><ErrorNotice error={models.error} /></div>}
                            {models.isPending && <Loading />}
                            {models.data && (models.data.models.length === 0
                                ? <EmptyState>{text ? 'No model matches.' : kind === 'own' ? 'No room has drawn a floor plan of its own.' : 'No room models yet.'}</EmptyState>
                                : (
                                        <ul className={cx('divide-y divide-line transition-opacity', models.isFetching && 'opacity-60')}>
                                            {models.data.models.map(x => (
                                                <li key={x.id}>
                                                    <button type="button" onClick={() => go({ model: x.id })} className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left', rowFill(selected === x.id))}>
                                                        <LayoutGrid className={cx('size-5 shrink-0', x.error ? 'text-bad' : x.enabled ? 'text-accent' : 'text-muted')} />
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate font-mono text-sm">{x.name}</span>
                                                            <span className="block truncate text-xs text-muted">
                                                                {x.error ? `Left out: ${x.error}` : `${x.width} × ${x.height} · ${plural(x.tiles, 'tile')} · door ${x.doorX}, ${x.doorY}`}
                                                            </span>
                                                        </span>
                                                        {x.error && <Badge tone="red">broken</Badge>}
                                                        {x.custom && kind === 'all' && <Badge>room's own</Badge>}
                                                        {!x.enabled && <Badge tone="amber">not offered</Badge>}
                                                        <span className="shrink-0 text-xs text-muted tabular-nums">{plural(x.rooms, 'room')}</span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    ))}
                        </Panel>
                        {selected !== null && (
                            <div ref={editor} className="min-w-0 scroll-mt-4">
                                <Panel
                                    title={selected === 'new' ? 'New model' : model.data?.item.name ?? 'Model'}
                                    description={selected !== 'new' && model.data ? `#${model.data.item.id}` : undefined}
                                    actions={<Button variant="ghost" icon={<ArrowLeft />} onClick={() => go({ model: null })} className="lg:hidden">All models</Button>}
                                >
                                    {selected === 'new' && <ModelEditor key="new" detail={null} canManage={canManage} onSaved={id => go({ model: id })} onDeleted={() => go({ model: null })} />}
                                    {typeof selected === 'number' && model.isPending && <Loading />}
                                    {typeof selected === 'number' && model.error && <div className="p-4"><ErrorNotice error={model.error} /></div>}
                                    {typeof selected === 'number' && model.data && <ModelEditor key={JSON.stringify(model.data)} detail={model.data} canManage={canManage} onSaved={id => go({ model: id })} onDeleted={() => go({ model: null })} />}
                                </Panel>
                            </div>
                        )}
                        {selected === null && models.data && models.data.models.length > 0 && (
                            <div className="max-lg:hidden"><EmptyState framed>Pick a model to see its plan.</EmptyState></div>
                        )}
                    </div>
                </div>
            </PageBody>
        </>
    );
};
