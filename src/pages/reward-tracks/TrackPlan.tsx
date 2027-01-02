import { TriangleAlert } from 'lucide-react';

import type { RewardTrackImportChange, RewardTrackImportPlan } from '#/api/rewardTracks';
import { Badge, Checkbox, Stat } from '#/components/ui';
import { plural } from '#/lib/plural';
import type { CaptureTrack } from '#/pages/import/recognise';

import { ACTIONS } from './trackActions';

/** Ids added, changed and removed, as `+a ~b -c` lines. */
const IdChanges = ({ label, added, changed, removed }: { label: string; added: string[]; changed: string[]; removed: string[] }) => {
    if (added.length + changed.length + removed.length === 0) return <p className="text-xs text-muted">{label}: no change</p>;

    return (
        <div className="flex flex-col gap-1 text-xs">
            <span className="font-medium">{label}</span>
            {added.length > 0 && <p className="font-mono text-2xs break-words text-good">+ {added.join(' ')}</p>}
            {changed.length > 0 && <p className="font-mono text-2xs break-words text-warn">~ {changed.join(' ')}</p>}
            {removed.length > 0 && <p className="font-mono text-2xs break-words text-bad">- {removed.join(' ')}</p>}
        </div>
    );
};

const TrackChange = ({ change, onOpen }: { change: RewardTrackImportChange; onOpen: (id: string) => void }) => {
    const action = ACTIONS[change.action];

    return (
        <li className="card flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
                <Badge tone={action.tone}>{action.label}</Badge>
                <button type="button" onClick={() => onOpen(change.id)} className="font-mono text-sm font-semibold hover:underline">{change.id}</button>
                {change.premiumChanged && <Badge tone="amber">premium changes</Badge>}
                {change.themeChanged && <Badge tone="amber">theme changes</Badge>}
            </div>
            {change.action !== 'unchanged' && (
                <div className="grid gap-3 sm:grid-cols-2">
                    <IdChanges label="Tasks" added={change.tasksAdded} changed={change.tasksChanged} removed={change.tasksRemoved} />
                    <IdChanges label="Prizes" added={change.prizesAdded} changed={change.prizesChanged} removed={change.prizesRemoved} />
                </div>
            )}
            {change.warnings.length > 0 && (
                <details className="rounded-lg bg-warn-soft">
                    <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs text-warn">
                        <TriangleAlert className="size-3.5" />
                        {plural(change.warnings.length, 'thing')} this hotel cannot do of it
                    </summary>
                    <ul className="px-3 pb-2 font-mono text-2xs leading-relaxed">{change.warnings.map(x => <li key={x}>{x}</li>)}</ul>
                </details>
            )}
        </li>
    );
};

/** The tracks a capture has, each ticked to be taken in. */
export const TrackPicks = ({ tracks, skipped, onToggle: toggle }: { tracks: CaptureTrack[]; skipped: ReadonlySet<string>; onToggle: (id: string, on: boolean) => void }) => (
    <>
        {tracks.map((track, index) => {
            const id = String(track.id ?? '');

            return (
                <Checkbox
                    key={`${id}-${index}`}
                    label={<span className="font-mono">{id || '(no id)'}</span>}
                    hint={`${plural(track.tasks?.length ?? 0, 'task')}, ${plural(track.prizes?.length ?? 0, 'prize')}`}
                    checked={!skipped.has(id)}
                    onChange={on => toggle(id, on)}
                />
            );
        })}
    </>
);

/** What taking a capture's tracks in would do, track by track. */
export const TrackPlan = ({ data, onOpen }: { data: RewardTrackImportPlan; onOpen: (id: string) => void }) => (
    <>
        <div className="grid grid-cols-3 gap-2">
            {([ 'added', 'changed', 'unchanged' ] as const).map(action => (
                <Stat key={action} label={action === 'unchanged' ? 'the same' : action} value={data.tracks.filter(x => x.action === action).length} compact />
            ))}
        </div>
        {!data.changes && <p className="text-xs text-muted">Nothing to do: the hotel's tracks are in line with the capture.</p>}
        <ul className="flex flex-col gap-3">{data.tracks.map(x => <TrackChange key={x.id} change={x} onOpen={onOpen} />)}</ul>
    </>
);
