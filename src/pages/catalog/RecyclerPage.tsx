import { Plus, Save, Star, Trash2, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { RECYCLER_LEVELS, recyclerCalls, type RecyclerLevel, type RecyclerPrize, useRecyclerEdit, useRecyclerTable } from '#/api/recycler';
import { ask } from '#/components/confirm';
import { Modal, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, EmptyState, ErrorNotice, IconButton, Input, Labeled, Loading, PageBody, PageHeader, Panel, Select, TextLink } from '#/components/ui';
import { plural } from '#/lib/plural';

import { catalogTabs } from './catalogTabs';
import { FurniThumb } from './ProductIcon';
import { ItemPicker } from './ProductsEditor';

/** Odds as a whole number of one or more; null for anything else. */
const oddsOf = (text: string) => {
    const odds = Number(text);

    return Number.isInteger(odds) && odds >= 1 ? odds : null;
};

/** One prize: its icon, class name and name, marked when the hotel has no furni called that. */
const PrizeRow = ({ prize, canManage, showLevel }: { prize: RecyclerPrize; canManage: boolean; showLevel?: boolean }) => {
    const remove = useRecyclerEdit(recyclerCalls.deletePrize);

    return (
        <li className="flex items-center gap-3 px-4 py-2">
            <FurniThumb name={prize.furni} />
            <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-sm">{prize.furni}</span>
                <span className="block truncate text-xs text-muted">{prize.known ? prize.name || 'no name' : 'No furni is called this, so no recycle gives it.'}</span>
            </span>
            {showLevel && <Badge>level {prize.level}</Badge>}
            {!prize.known && <Badge tone="amber">not in this hotel</Badge>}
            {canManage && (
                <IconButton
                    label={`Remove ${prize.furni}`}
                    icon={<X />}
                    tone="bad"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate([ prize.id ], { onSuccess: () => toast(`Removed ${prize.furni} from level ${prize.level}.`), onError: toastError })}
                />
            )}
        </li>
    );
};

/** A level: its odds, its prizes, and a furni to add to them. */
const LevelPanel = ({ level, lowest, canManage }: { level: RecyclerLevel; lowest: boolean; canManage: boolean }) => {
    const [ odds, setOdds ] = useState(String(level.odds));
    const save = useRecyclerEdit(recyclerCalls.saveLevel);
    const remove = useRecyclerEdit(recyclerCalls.deleteLevel);
    const add = useRecyclerEdit(recyclerCalls.addPrize);
    const changed = oddsOf(odds) !== level.odds;

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const value = oddsOf(odds);

        if (value !== null)
            save.mutate([ level.id, level.level, value ], { onSuccess: () => toast(`Level ${level.level} is one in ${value.toLocaleString()}.`), onError: toastError });
    };

    return (
        <Panel
            title={<span className="inline-flex items-center gap-2 align-middle"><Star className="size-4 text-accent" aria-hidden />Level {level.level}</span>}
            count={level.prizes.length}
            description={lowest
                ? 'The lowest level: a recycle gives one of these when no rarer level comes up, so its odds are never rolled.'
                : `One recycle in ${level.odds.toLocaleString()} gives one of these.`}
            actions={canManage && (
                <form onSubmit={submit} className="flex items-center gap-2">
                    <span className="text-xs text-muted">1 in</span>
                    <Input small type="number" min={1} value={odds} onChange={event => setOdds(event.target.value)} aria-label={`Odds of level ${level.level}`} className="w-24 font-mono" />
                    {changed && <Button type="submit" icon={<Save />} disabled={save.isPending || oddsOf(odds) === null}>Save</Button>}
                    <IconButton
                        label={`Delete level ${level.level}`}
                        icon={<Trash2 />}
                        tone="bad"
                        disabled={remove.isPending}
                        onClick={() => ask({
                            title: `Delete level ${level.level}?`,
                            body: level.prizes.length > 0 ? `Its ${plural(level.prizes.length, 'prize')} go with it.` : 'It has no prizes.',
                            confirm: 'Delete',
                        }, () => remove.mutate([ level.id ], { onSuccess: () => toast(`Deleted level ${level.level}.`), onError: toastError }))}
                    />
                </form>
            )}
            className="overflow-clip"
        >
            {level.prizes.length === 0
                ? <p className="px-4 py-3 text-sm text-muted">No prizes, so the client lists no level {level.level} and no recycle gives one.</p>
                : <ul className="divide-y divide-line">{level.prizes.map(prize => <PrizeRow key={prize.id} prize={prize} canManage={canManage} />)}</ul>}
            {canManage && (
                <div className="border-t border-line px-4 py-3">
                    <ItemPicker
                        value={{ id: null, name: null }}
                        disabled={add.isPending}
                        onPick={item => add.mutate([ level.level, item.name ], { onSuccess: () => toast(`Added ${item.name} to level ${level.level}.`), onError: toastError })}
                    />
                </div>
            )}
        </Panel>
    );
};

/** A level to add: one of the numbers the table doesn't have, and its odds. */
const LevelForm = ({ free, start, onAdded }: { free: number[]; start: number; onAdded: () => void }) => {
    const [ level, setLevel ] = useState(start);
    const [ odds, setOdds ] = useState('');
    const add = useRecyclerEdit(recyclerCalls.addLevel);
    const value = oddsOf(odds);

    return (
        <ModalBody
            onSubmit={(event) => {
                event.preventDefault();

                if (value !== null)
                    add.mutate([ level, value ], {
                        onSuccess: () => {
                            toast(`Added level ${level}.`);
                            onAdded();
                        },
                    });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-2">
                <Labeled label="Level" hint="The client shows a star for each, 1 to 8.">
                    <Select value={level} onChange={event => setLevel(Number(event.target.value))} className="w-full">
                        {free.map(x => <option key={x} value={x}>Level {x}</option>)}
                    </Select>
                </Labeled>
                <Labeled label="Odds" hint="One recycle in how many gives a prize of it. Rarer levels are rolled first.">
                    <Input type="number" min={1} value={odds} onChange={event => setOdds(event.target.value)} placeholder="40" required className="w-full font-mono" />
                </Labeled>
            </div>
            {add.error && <ErrorNotice error={add.error} />}
            <div className="flex justify-end">
                <Button type="submit" icon={<Plus />} disabled={add.isPending || value === null}>Add level</Button>
            </div>
        </ModalBody>
    );
};

/**
 * The recycler's prize table: what a player gets for the furni they put in. Each level has the
 * odds a recycle gives a prize of it and the furni it gives; the rarest level whose roll comes up
 * wins, else the lowest. With no level that has a prize, the recycler is closed. A change is used
 * by the next recycle. Packs bring levels and prizes too (the Plugins page); a prize whose level
 * the table lacks waits at the foot of the page.
 */
export const RecyclerPage = () => {
    const { data, error, isPending } = useRecyclerTable();
    const [ adding, setAdding ] = useState<number | null>(null);
    const canManage = data?.canManage ?? false;
    const levels = data?.levels ?? [];
    const unlevelled = data?.unlevelled ?? [];
    const free = RECYCLER_LEVELS.filter(x => !levels.some(level => level.level === x));
    const prizes = levels.reduce((sum, level) => sum + level.prizes.length, 0);
    const waiting = [ ...new Set(unlevelled.map(x => x.level)) ];

    return (
        <>
            <PageHeader title="Catalog" tabs={catalogTabs('recycler')} description={data && `${plural(levels.length, 'level')} · ${plural(prizes, 'prize')}`}>
                {canManage && free.length > 0 && <Button icon={<Plus />} onClick={() => setAdding(free[0] ?? null)}>Add level</Button>}
            </PageHeader>
            <PageBody>
                {error && <ErrorNotice error={error} />}
                {isPending && <Loading />}
                {data && levels.length === 0 && (
                    <Panel>
                        <EmptyState>
                            No prize table, so the recycler is closed. Habbo&apos;s Eco furni table is the habbo-recycler pack: install it on the <TextLink inline to="/plugins">Plugins page</TextLink>, or add your own levels here.
                        </EmptyState>
                    </Panel>
                )}
                {levels.map((level, index) => <LevelPanel key={`${level.id}:${level.odds}`} level={level} lowest={index === 0} canManage={canManage} />)}
                {unlevelled.length > 0 && (
                    <Panel
                        title="Prizes without a level"
                        count={unlevelled.length}
                        description="A pack brought these for a level the table has no odds for. No recycle gives them until the level is added."
                        actions={canManage && waiting.map(level => <Button key={level} variant="secondary" icon={<Plus />} onClick={() => setAdding(level)}>Add level {level}</Button>)}
                        className="overflow-clip"
                    >
                        <ul className="divide-y divide-line">{unlevelled.map(prize => <PrizeRow key={prize.id} prize={prize} canManage={canManage} showLevel />)}</ul>
                    </Panel>
                )}
                <Modal open={adding !== null} onClose={() => setAdding(null)} title="New level" className="sm:max-w-xl">
                    {adding !== null && <LevelForm key={adding} free={free} start={adding} onAdded={() => setAdding(null)} />}
                </Modal>
            </PageBody>
        </>
    );
};
