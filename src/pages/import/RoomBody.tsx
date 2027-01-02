import { useQuery } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';

import { useMe } from '#/api/queries';
import { roomCopyCalls, type RoomCopyPlan, useRoomCategories } from '#/api/rooms';
import { ErrorNotice, Field, Labeled, Loading, Select, Stat } from '#/components/ui';
import { plural } from '#/lib/plural';
import { CategoryOptions } from '#/pages/rooms/CategoryOptions';

import type { ImportItem, RoomDraft } from './items';
import { usePlanStatus } from './planStatus';

/** What a room file comes to: how much of it is built, the furni this hotel lacks, and what is left out or changed. */
const PlanView = ({ plan }: { plan: RoomCopyPlan }) => {
    const missing = plan.missing.reduce((sum, x) => sum + x.count, 0);

    return (
        <section className="flex min-w-0 flex-col gap-3">
            <div>
                <h2 className="text-sm font-semibold">{plan.name || 'A room with no name'}</h2>
                <p className="text-xs text-muted">
                    {plan.copiedFrom && <>Was {plan.copiedFrom}'s. </>}
                    {plan.width} by {plan.length} tiles, {plan.model ? <>on this hotel's model <span className="font-mono">{plan.model}</span></> : 'on a floor plan of its own'}.
                </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6">
                {[
                    { label: 'Floor furni', value: plan.floorItems },
                    { label: 'Wall furni', value: plan.wallItems },
                    { label: 'Wired boxes set', value: plan.wiredBoxes },
                    { label: 'Bots', value: plan.bots },
                    { label: 'Pets', value: plan.pets },
                    { label: 'Furni missing', value: missing },
                ].map(x => <Stat key={x.label} label={x.label} value={x.value.toLocaleString()} compact />)}
            </div>
            {plan.missing.length > 0 && (
                <div className="card">
                    <h3 className="border-b border-line px-3 py-2 text-xs text-muted">
                        {plural(plan.missing.length, 'kind')} of furni this hotel doesn't have: the room is built without them
                    </h3>
                    <ul className="max-h-80 overflow-y-auto px-3 py-2 text-xs">
                        {plan.missing.map(x => (
                            <li key={x.name} className="flex gap-2 py-0.5">
                                <span className="min-w-0 flex-1 truncate font-mono text-2xs">{x.name}</span>
                                <span className="text-muted tabular-nums">{x.count.toLocaleString()}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {plan.notes.length > 0
                ? (
                        <ul className="flex flex-col gap-1.5" aria-label="What is left out or changed">
                            {plan.notes.map(x => (
                                <li key={x.text} className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-xs break-words">
                                    <TriangleAlert className="mt-px size-3.5 shrink-0 text-warn" />
                                    <span className="min-w-0">{x.text}{x.count > 1 && ` (${x.count.toLocaleString()})`}.</span>
                                </li>
                            ))}
                        </ul>
                    )
                : plan.missing.length === 0 && <p className="text-xs text-muted">Everything in the file is built.</p>}
        </section>
    );
};

/**
 * A room's file: what a room's Export button saves, on this hotel or another, or the QX script
 * "Room Copy" saves of a room on Habbo. What would be built, and whose, named what and where the
 * new room is.
 */
export const RoomBody = ({ item, copy, onChange, disabled }: { item: ImportItem; copy: object; onChange: (change: Partial<ImportItem>) => void; disabled: boolean }) => {
    const { data: me } = useMe();
    const categories = useRoomCategories();
    const planned = useQuery({
        queryKey: [ 'import', 'room', item.id ],
        queryFn: () => roomCopyCalls.preview(copy),
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
    });
    const room = item.room;
    const set = (to: Partial<RoomDraft>) => onChange({ room: { ...room, ...to } });
    const owner = me?.name;
    const name = planned.data?.name;

    usePlanStatus({ ready: !!planned.data && !planned.isFetching }, onChange);

    // Theirs, and named as it was, until they say otherwise: staff look a copy over in a room of their own first.
    useEffect(() => {
        if ((room.owner === null && owner !== undefined) || (room.name === null && name !== undefined))
            set({ owner: room.owner ?? owner ?? null, name: room.name ?? name ?? null });
        // Once each is known; what staff type after is theirs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ owner, name ]);

    return (
        <>
            {planned.error && <ErrorNotice error={planned.error} />}
            {planned.isPending && <Loading />}
            {planned.data && (
                <>
                    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-3">
                        <Field label="Owner" name={`owner-${item.id}`} value={room.owner ?? ''} onChange={event => set({ owner: event.target.value })} autoComplete="off" hint="Who gets the room and everything in it." />
                        <Field label="Room name" name={`room-${item.id}`} value={room.name ?? ''} onChange={event => set({ name: event.target.value })} autoComplete="off" />
                        <Labeled label="Category">
                            <Select value={room.category} onChange={event => set({ category: event.target.value })}>
                                <option value="" disabled>Pick one</option>
                                <CategoryOptions groups={categories.data} />
                            </Select>
                        </Labeled>
                    </fieldset>
                    {categories.error && <ErrorNotice error={categories.error} />}
                    <PlanView plan={planned.data} />
                </>
            )}
        </>
    );
};
