import { useMutation } from '@tanstack/react-query';
import { FileUp, Hammer, Layers, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { previewRewardTrackImport, type RewardTrackImportRequest, useImportRewardTracks } from '#/api/rewardTracks';
import { ask } from '#/components/confirm';
import { celebrate, toast, toastError } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, IconTile, Label } from '#/components/ui';
import { type CaptureTrack, trackCaptureIn } from '#/pages/import/recognise';

import { ACTIONS } from './trackActions';
import { TrackPicks, TrackPlan } from './TrackPlan';

/**
 * Taking Habbo's reward tracks in from a capture of what its client was sent at login (the
 * `RewardTracks` message). It is planned first - each track added, changed or the same, its tasks
 * and prizes added, changed and removed, and what this hotel cannot do of it - and nothing changes
 * until it is imported. A changed track keeps the hotel's own choices: on or off, its dates, and
 * the furni and name a kept prize gives.
 */
export const ImportTracks = ({ onOpen }: { onOpen: (id: string) => void }) => {
    const [ capture, setCapture ] = useState<{ name: string; json: { tracks: CaptureTrack[] } } | null>(null);
    const [ readError, setReadError ] = useState<string | null>(null);
    const [ skipped, setSkipped ] = useState<Set<string>>(new Set());
    const plan = useMutation({ mutationFn: previewRewardTrackImport });
    const run = useImportRewardTracks();
    const ids = (capture?.json.tracks ?? []).map(x => String(x.id ?? ''));
    const only = ids.filter(x => !skipped.has(x));

    const request = (): RewardTrackImportRequest => ({ capture: capture?.json ?? null, only: skipped.size > 0 ? only : null });

    const pick = async (file: File | undefined) => {
        plan.reset();
        setReadError(null);
        setCapture(null);
        setSkipped(new Set());

        if (!file) return;

        try {
            const json = trackCaptureIn(JSON.parse(await file.text()) as unknown);

            if (json) setCapture({ name: file.name, json });
            else setReadError(`${file.name} holds no RewardTracks message (a "tracks" list).`);
        } catch {
            setReadError(`${file.name} is not JSON.`);
        }
    };

    const toggle = (id: string, on: boolean) => {
        setSkipped((previous) => {
            const next = new Set(previous);

            if (on) next.delete(id);
            else next.add(id);

            return next;
        });
        plan.reset();
    };

    const apply = (button: HTMLElement) => {
        const changing = plan.data?.tracks.filter(x => x.action !== 'unchanged') ?? [];

        ask({
            title: `Import ${changing.length === 1 ? 'the track' : `${changing.length} tracks`}?`,
            body: `${changing.map(x => `${x.id} (${ACTIONS[x.action].label})`).join(', ')}, in one step. Everyone online is sent the tracks again at once.`,
            confirm: 'Import',
        }, () => {
            run.mutate(request(), {
                onSuccess: (result) => {
                    celebrate(button);
                    toast(result.saved ? `Imported ${result.tracks.filter(x => x.action !== 'unchanged').map(x => x.id).join(', ')}.` : 'Nothing to import: the tracks are in line with the capture.');
                    plan.mutate(request());
                },
                onError: toastError,
            });
        });
    };

    const data = plan.data;

    return (
        <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
            <div className="card flex flex-col gap-4 p-4 xl:sticky xl:top-4">
                <div className="flex items-start gap-3">
                    <IconTile><FileUp /></IconTile>
                    <div>
                        <h2 className="text-sm font-semibold">Import from a Habbo capture</h2>
                        <p className="text-xs leading-relaxed text-muted">The RewardTracks message Habbo's client is sent at login, decoded: its tracks, tasks, levels, prizes and premium become the hotel's. You see what changes before anything is made.</p>
                    </div>
                </div>

                <section className="flex flex-col gap-1.5">
                    <Label as="h3">Capture</Label>
                    <input type="file" accept=".json,application/json" aria-label="Capture file" onChange={event => void pick(event.target.files?.[0])} className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs" />
                    {capture && <span className="font-mono text-2xs text-muted">{capture.name}</span>}
                    {readError && <span className="text-xs text-warn">{readError}</span>}
                </section>

                {capture && (
                    <section className="flex flex-col gap-2">
                        <Label as="h3">Tracks in it</Label>
                        <TrackPicks tracks={capture.json.tracks} skipped={skipped} onToggle={toggle} />
                    </section>
                )}

                {plan.error && <ErrorNotice error={plan.error} />}
                <Button icon={<Sparkles />} disabled={!capture || only.length === 0 || plan.isPending} onClick={() => plan.mutate(request())}>
                    {plan.isPending ? 'Planning…' : data ? 'Plan again' : 'Plan it'}
                </Button>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
                {!data && (
                    <EmptyState framed icon={<Layers className="text-accent" />}>
                        Pick a capture and plan it. Each track shows here with what happens to it, before anything is made.
                    </EmptyState>
                )}
                {data && (
                    <>
                        <TrackPlan data={data} onOpen={onOpen} />
                        {data.changes && (
                            <div className="save-bar flex flex-wrap items-center gap-3 p-3">
                                <span className="mr-auto text-xs text-muted">Live as soon as it is saved: everyone online is sent the tracks again.</span>
                                <Button icon={<Hammer />} disabled={run.isPending} onClick={event => apply(event.currentTarget)}>
                                    {run.isPending ? 'Importing…' : 'Import'}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
