import { useQueryClient } from '@tanstack/react-query';
import { CloudDownload, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';

import { type HotelUpdates, type UpdateResult, type UpdateRun, type UpdateStep, type UpdateVersion, useCheckForUpdates, useHotelUpdates, useSetAutomaticUpdates, useUpdateHotel, useUpdateLog } from '#/api/hotelUpdates';
import { useServerRestart } from '#/api/server';
import { ask } from '#/components/confirm';
import { LogFold } from '#/components/FoldedLog';
import { LogBox } from '#/components/LogBox';
import { RestartServer } from '#/components/RestartServer';
import { toastError } from '#/components/toast';
import { Ago, Badge, type BadgeTone, Button, EmptyState, ErrorNotice, Input, Labeled, Loading, PageBody, PageHeader, Panel, Segmented, Switch, WarningNotice } from '#/components/ui';
import { cx } from '#/lib/cx';
import { PANEL_VERSION_KEY } from '#/lib/panelVersion';
import { plural } from '#/lib/plural';

const STATES: Record<UpdateVersion['state'], { label: string; tone: BadgeTone }> = {
    current: { label: 'up to date', tone: 'green' },
    available: { label: 'update ready', tone: 'accent' },
    waiting: { label: 'needs your yes', tone: 'amber' },
    postponed: { label: 'put off', tone: 'amber' },
    failed: { label: 'failed', tone: 'red' },
};

const OUTCOMES: Record<UpdateResult['outcome'], { label: string; tone: BadgeTone }> = {
    updated: { label: 'updated', tone: 'green' },
    nothing: { label: 'nothing was new', tone: 'neutral' },
    waiting: { label: 'needs your yes', tone: 'amber' },
    postponed: { label: 'put off', tone: 'amber' },
    failed: { label: 'failed', tone: 'red' },
};

const STEPS: Record<Exclude<UpdateStep, 'restoring'>, string> = {
    building: 'Building the new version. The hotel runs on meanwhile',
    checking: 'Checking that it takes your plugins and your database',
    counting: 'Players are warned. The hotel closes when the countdown ends',
    backingUp: 'Backing up the database',
    migrating: 'Updating the database',
    starting: 'Starting the hotel',
};

/** The steps of an update: those that restart nothing end with the first. */
const STEP_ORDER = Object.keys(STEPS) as (keyof typeof STEPS)[];

const short = (commit: string) => commit.slice(0, 9);

/** An update's log, which is only asked for once it is opened. */
const Log = ({ name, running }: { name: string; running: boolean }) => <LogFold><OpenLog name={name} running={running} /></LogFold>;

const OpenLog = ({ name, running }: { name: string; running: boolean }) => {
    const { data, error } = useUpdateLog(name, running);

    if (error && !data)
        return <ErrorNotice error={error} />;

    return data ? <LogBox text={data.text} running={running} /> : <Loading />;
};

/** The update under way, step by step. `unreachable` while the server it restarts doesn't answer. */
const RunPanel = ({ run, unreachable }: { run: UpdateRun; unreachable: boolean }) => {
    const queryClient = useQueryClient();
    const { data: restart } = useServerRestart();
    const at = STEP_ORDER.indexOf(run.step as keyof typeof STEPS);

    // The countdown is the hotel's own, which is called off where every other one is.
    useEffect(() => {
        void queryClient.invalidateQueries({ queryKey: [ 'server-restart' ] });
    }, [ run.step, queryClient ]);

    return (
        <Panel
            title="Updating the hotel"
            description={(
                <>
                    Started <Ago at={run.since} />
                    {run.by && ` by ${run.by}`}
                </>
            )}
        >
            <div className="flex flex-col gap-3 p-4">
                {run.step === 'restoring'
                    ? <WarningNotice>The new version didn&apos;t work. The version before it is being put back, with the database as it was.</WarningNotice>
                    : (
                            <ol className="flex flex-col gap-2">
                                {STEP_ORDER.map((step, index) => (
                                    <li key={step} aria-current={index === at ? 'step' : undefined} className={cx('flex items-center gap-2.5 text-sm', index > at && 'text-muted')}>
                                        <span
                                            aria-hidden
                                            className={cx('size-2 shrink-0 rounded-full', index < at ? 'bg-good' : index === at ? 'animate-pulse bg-accent-solid' : 'bg-line')}
                                        />
                                        {STEPS[step]}
                                    </li>
                                ))}
                            </ol>
                        )}
                {unreachable && <p role="status" className="text-sm text-muted">The server doesn&apos;t answer while it is replaced. This page goes on by itself when it does.</p>}
                {run.step === 'counting' && restart?.scheduled && !unreachable && <RestartServer compact />}
                {run.log && <Log name={run.log} running />}
            </div>
        </Panel>
    );
};

const VersionPanel = ({ version, canAsk, onUpdate }: { version: UpdateVersion; canAsk: boolean; onUpdate: (version: UpdateVersion, anyway: boolean) => void }) => {
    const state = STATES[version.state];
    const more = version.commitCount - version.commits.length;

    return (
        <Panel
            title={(
                <span className="flex items-center gap-2">
                    Hotel
                    <Badge tone={state.tone}>{state.label}</Badge>
                </span>
            )}
            description="The server, this panel and the website: one version, so they always fit each other. The game client is on its own page, Client."
            actions={version.state !== 'current' && (
                <Button
                    variant={version.state === 'waiting' ? 'danger' : 'primary'}
                    icon={<CloudDownload />}
                    disabled={!canAsk}
                    onClick={() => onUpdate(version, version.state === 'waiting')}
                >
                    {version.state === 'waiting' ? 'Update anyway' : version.state === 'failed' ? 'Try again' : 'Update now'}
                </Button>
            )}
        >
            <div className="flex flex-col gap-3 p-4">
                <p className="text-sm text-muted">
                    {version.live
                        ? (
                                <>
                                    <span className="font-mono text-ink">{short(version.live)}</span> is live
                                    {version.liveAt && <>, since <Ago at={version.liveAt} /></>}.
                                </>
                            )
                        : 'None is live yet.'}
                    {version.state !== 'current' && (
                        <>
                            {' '}<span className="font-mono text-ink">{short(version.newest)}</span> is the newest
                            {version.newestAt && <>, from <Ago at={version.newestAt} /></>}.
                            {version.restarts ? ' The hotel restarts for it.' : ' The hotel doesn\'t restart for it.'}
                        </>
                    )}
                </p>
                {version.message && (version.state === 'failed' ? <ErrorNotice error={new Error(version.message)} /> : <WarningNotice>{version.message}</WarningNotice>)}
                {version.commits.length > 0 && (
                    <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                        {version.commits.map(commit => (
                            <li key={`${commit.repository} ${commit.commit}`} className="flex items-baseline gap-3 px-3 py-2 text-ui">
                                <span className="min-w-0 flex-1 wrap-anywhere">{commit.title}</span>
                                <span className="shrink-0 text-xs text-muted max-sm:hidden" title={commit.commit}>{commit.repository}</span>
                                <Ago at={commit.at} className="shrink-0 text-xs text-muted tabular-nums" />
                            </li>
                        ))}
                        {more > 0 && <li className="px-3 py-2 text-xs text-muted">{`And ${plural(more, 'older change')}.`}</li>}
                    </ul>
                )}
            </div>
        </Panel>
    );
};

const WHEN = [
    { value: 'any', label: 'As soon as it is there' },
    { value: 'at', label: 'At a time of day' },
];

/** What a time is when one is first chosen: when few players are online. */
const QUIET_TIME = '05:00';

const AutomaticPanel = ({ updates }: { updates: HotelUpdates }) => {
    const set = useSetAutomaticUpdates();
    const [ time, setTime ] = useState(updates.at ?? QUIET_TIME);
    const disabled = !updates.listens || set.isPending;
    const save = (enabled: boolean, at: string | null) => set.mutate({ enabled, at }, { onError: toastError });

    return (
        <Panel title="Automatic updates" description="A new version goes live by itself once it passed every check.">
            <div className="flex flex-col gap-4 p-4">
                <Switch
                    label="Update the hotel by itself"
                    hint="Players are warned with a countdown before it restarts."
                    checked={updates.automatic}
                    disabled={disabled}
                    onChange={on => save(on, updates.at)}
                />
                {updates.automatic && (
                    <div className="flex flex-wrap items-end gap-4 border-t border-line pt-4">
                        <Labeled label="When" group>
                            <Segmented label="When" value={updates.at ? 'at' : 'any'} disabled={disabled} options={WHEN} onChange={value => save(true, value === 'at' ? time : null)} />
                        </Labeled>
                        {updates.at && (
                            <Labeled label="Time (the server's clock)">
                                <Input
                                    type="time"
                                    required
                                    value={time}
                                    disabled={disabled}
                                    onChange={event => setTime(event.target.value)}
                                    onBlur={() => time && time !== updates.at && save(true, time)}
                                />
                            </Labeled>
                        )}
                    </div>
                )}
            </div>
        </Panel>
    );
};

const LastPanel = ({ last }: { last: UpdateResult }) => {
    const outcome = OUTCOMES[last.outcome];

    return (
        <Panel
            title={(
                <span className="flex items-center gap-2">
                    Last update
                    <Badge tone={outcome.tone}>{outcome.label}</Badge>
                </span>
            )}
            description={(
                <>
                    <Ago at={last.at} />
                    {last.by && `, asked for by ${last.by}`}
                </>
            )}
        >
            <div className="flex flex-col gap-2 p-4">
                {last.message && <p className="text-sm wrap-anywhere">{last.message}</p>}
                {last.log ? <Log key={last.log} name={last.log} running={false} /> : !last.message && <p className="text-sm text-muted">There was nothing to do.</p>}
            </div>
        </Panel>
    );
};

/**
 * Newer versions of the hotel: what is live, what is new and what it brings, putting it live with the countdown
 * players are warned by, the update under way, and whether it updates by itself. The updater beside the server does the
 * work, and goes on when nobody looks. Holders of `admin.server.update` only.
 */
export const HotelUpdatesPage = () => {
    const queryClient = useQueryClient();
    const { data, error, isPending } = useHotelUpdates();
    const update = useUpdateHotel();
    const check = useCheckForUpdates();
    const ended = data?.last?.at;

    // An update of the hotel brings this panel along.
    useEffect(() => {
        if (ended)
            void queryClient.invalidateQueries({ queryKey: PANEL_VERSION_KEY });
    }, [ ended, queryClient ]);

    const busy = !data?.listens || data.asked || data.running !== null || update.isPending || check.isPending;

    const doUpdate = (version: UpdateVersion, anyway: boolean) => ask({
        title: anyway ? 'Update the hotel anyway?' : 'Update the hotel now?',
        body: version.restarts
            ? `${anyway ? `${version.message} ` : ''}It is built first. Then players are warned with a countdown, and the hotel closes for a few minutes: its database is backed up before anything changes. If the new version doesn't come up, the version before it is put back.`
            : 'The new version goes live once it is built. Nobody is disconnected.',
        confirm: anyway ? 'Update anyway' : 'Update',
        danger: anyway,
    }, () => update.mutate({ anyway }, { onError: toastError }));

    return (
        <>
            <PageHeader title="Updates" description={data?.checkedAt ? <>Last checked <Ago at={data.checkedAt} /></> : undefined}>
                <Button variant="secondary" icon={<RefreshCw />} disabled={busy} onClick={() => check.mutate(undefined, { onError: toastError })}>
                    {data?.asked ? 'Asked…' : 'Check now'}
                </Button>
            </PageHeader>
            <PageBody>
                {isPending && <Loading />}
                {error && !data && <ErrorNotice error={error} />}
                {data && !data.version && (
                    <EmptyState framed icon={<CloudDownload className="text-muted" />}>
                        This server has no updater the panel can ask. The installer sets one up. On Ploi, it is a second daemon: <span className="font-mono">bash /home/ploi/&lt;site&gt;/scripts/ploi/update.sh --listen</span>
                    </EmptyState>
                )}
                {data?.version && !data.listens && (
                    <WarningNotice>
                        The updater isn&apos;t there, so the panel can&apos;t start updates. On Ploi, start the daemon that runs <span className="font-mono">update.sh --listen</span>. On a server that the installer set up, run it once more, which keeps the hotel as it is: <span className="font-mono">curl -fsSL https://get.nitrodev.co/install.sh | sudo bash</span>
                    </WarningNotice>
                )}
                {data?.running && <RunPanel run={data.running} unreachable={error !== null} />}
                {data?.version && <VersionPanel version={data.version} canAsk={!busy} onUpdate={doUpdate} />}
                {data && !data.running && data.last && <LastPanel last={data.last} />}
                {data?.version && <AutomaticPanel key={data.at ?? ''} updates={data} />}
            </PageBody>
        </>
    );
};
