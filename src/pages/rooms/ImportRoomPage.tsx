import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileJson, FileUp, Hammer, TriangleAlert } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { useMe } from '#/api/queries';
import { roomCopyCalls, type RoomCopyPlan, useRoomCategories } from '#/api/rooms';
import { celebrate, toast } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, Field, FileButton, IconTile, Labeled, Loading, PageBody, PageHeader, Select, Stat, SuccessNotice, TextLink, WarningNotice } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { plural } from '#/lib/plural';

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
 * Importing a room: the JSON file a room's Export button saves, on this hotel or another, or the QX
 * script "Room Copy" saves of a room on Habbo. Picking a file only asks what it would come to;
 * nothing is made until Build room.
 */
export const ImportRoomPage = () => {
    const { data: me } = useMe();
    const tabs = useHubTabs('rooms');
    const categories = useRoomCategories();
    const queries = useQueryClient();
    const [ file, setFile ] = useState<{ name: string; copy: unknown } | null>(null);
    const [ readError, setReadError ] = useState<string | null>(null);
    const [ owner, setOwner ] = useState<string | null>(null);
    const [ name, setName ] = useState('');
    const [ category, setCategory ] = useState('');
    const preview = useMutation({
        mutationFn: roomCopyCalls.preview,
        onSuccess: plan => setName(plan.name),
    });
    const build = useMutation({
        mutationFn: roomCopyCalls.build,
        onSuccess: () => queries.invalidateQueries({ queryKey: [ 'rooms' ] }),
    });
    const plan = preview.data;
    // Theirs until they say whose: staff look a copy over in a room of their own first.
    const ownerName = owner ?? me?.name ?? '';

    const pick = async (picked: File) => {
        preview.reset();
        build.reset();
        setReadError(null);
        setFile(null);

        try {
            const copy = JSON.parse(await picked.text()) as unknown;

            setFile({ name: picked.name, copy });
            preview.mutate(copy);
        } catch {
            setReadError(`${picked.name} is not JSON.`);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!file)
            return;

        const button = event.currentTarget;

        build.mutate({ copy: file.copy, ownerName: ownerName.trim(), name: name.trim(), categoryId: Number(category) }, {
            onSuccess: (built) => {
                celebrate(button);
                toast(`Built ${built.name}, room ${built.roomId}.`);
            },
        });
    };

    return (
        <>
            <PageHeader title="Import a room" description="A room saved as a file, built here as a new one" tabs={tabs} />
            <PageBody>
                <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
                    <form onSubmit={handleSubmit} className="card flex flex-col gap-4 p-4 xl:sticky xl:top-4">
                        <div className="flex items-start gap-3">
                            <IconTile><FileUp /></IconTile>
                            <div>
                                <h2 className="text-sm font-semibold">Room file</h2>
                                <p className="text-xs leading-relaxed text-muted">From a Turbo hotel, it is what Export on a room's page saves. From Habbo, stand in the room and run the Room Copy script in QX Scripter; Habbo tells the most about a room of your own. Pick the file here to see what would be built.</p>
                            </div>
                        </div>

                        <div className="flex min-w-0 flex-col items-start gap-1.5">
                            <FileButton accept=".json,application/json" icon={<FileJson />} variant={plan ? 'secondary' : 'primary'} busy={preview.isPending || build.isPending} onFile={picked => void pick(picked)}>
                                {file ? 'Pick another file' : 'Pick a file'}
                            </FileButton>
                            {file && <span className="max-w-full truncate font-mono text-2xs text-muted" title={file.name}>{file.name}</span>}
                            {readError && <WarningNotice>{readError}</WarningNotice>}
                        </div>

                        {plan && (
                            <>
                                <Field label="Owner" name="owner" value={ownerName} onChange={event => setOwner(event.target.value)} required autoComplete="off" hint="The player who gets the room and everything in it." />
                                <Field label="Room name" name="name" value={name} onChange={event => setName(event.target.value)} required autoComplete="off" />
                                <Labeled label="Category">
                                    <Select value={category} onChange={event => setCategory(event.target.value)} required>
                                        <option value="" disabled>Pick one</option>
                                        {categories.data?.map(x => (
                                            <option key={x.id} value={x.id}>
                                                {x.name}
                                                {x.staffOnly ? ' (staff)' : ''}
                                                {x.visible ? '' : ' (hidden)'}
                                            </option>
                                        ))}
                                    </Select>
                                </Labeled>
                                {categories.error && <ErrorNotice error={categories.error} />}
                                {build.error && <ErrorNotice error={build.error} />}
                                {build.data && (
                                    <SuccessNotice>
                                        Built as <TextLink inline to={`/rooms/${build.data.roomId}`}>{build.data.name}</TextLink>, room {build.data.roomId}.
                                    </SuccessNotice>
                                )}
                                <Button type="submit" icon={<Hammer />} disabled={build.isPending || !ownerName.trim() || !name.trim() || !category}>
                                    {build.isPending ? 'Building…' : build.data ? 'Build it again' : 'Build room'}
                                </Button>
                            </>
                        )}
                    </form>

                    <div className="flex min-w-0 flex-col gap-4">
                        {preview.isPending && <Loading />}
                        {preview.error && <ErrorNotice error={preview.error} />}
                        {plan && <PlanView plan={plan} />}
                        {!plan && !preview.isPending && !preview.error && (
                            <EmptyState framed icon={<Hammer className="text-accent" />}>
                                Pick a file. What would be built shows here first, with the furni this hotel doesn't have and anything left out.
                            </EmptyState>
                        )}
                    </div>
                </div>
            </PageBody>
        </>
    );
};
