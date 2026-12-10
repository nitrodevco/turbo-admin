import { RotateCcw, Save, Trash2, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { type RewardTrack, useDeleteRewardTrack, useRewardTrack, useSaveRewardTrack } from '#/api/rewardTracks';
import { ask } from '#/components/confirm';
import { celebrate, toast, toastError } from '#/components/toast';
import { Badge, Button, CountInput, ErrorNotice, Input, Labeled, Loading, PageBody, PageHeader, Panel, Switch } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { usePathTab } from '#/lib/tabs';
import { inputToIso, isoToInput } from '#/lib/time';
import { useWarmClient } from '#/preview/clientFrame';

import { GamePreview } from './GamePreview';
import { useGamePreviewUrl, useTrackNames } from './hooks';
import { MenuItemText } from './MenuItemText';
import { blankTrack, css, problemsOf, STATUS, statusOf, THEME_NAMES, themeOf, trackPoints } from './model';
import { PrizesEditor } from './PrizesEditor';
import { StripPreview } from './StripPreview';
import { TasksEditor } from './TasksEditor';

const TABS = [
    { value: 'settings', label: 'Settings' },
    { value: 'tasks', label: 'Tasks' },
    { value: 'prizes', label: 'Prizes' },
    { value: 'preview', label: 'Preview' },
];

/** Whole numbers from an input, not below a floor. */
/** On or off, the dates, the theme and premium. */
const SettingsTab = ({ track, onChange }: { track: RewardTrack; onChange: (track: RewardTrack) => void }) => {
    const set = <K extends keyof RewardTrack>(key: K, value: RewardTrack[K]) => onChange({ ...track, [key]: value });
    const premium = track.premium;
    const status = STATUS[statusOf(track)];

    return (
        <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
            <Panel title="When players get it" description="Sent at login while it is on and within its dates; it counts nothing once it has ended.">
                <div className="flex flex-col gap-4 p-4">
                    <Switch label="On" checked={track.enabled} onChange={value => set('enabled', value)} />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Labeled label="Starts (UTC)" hint="Empty: from now.">
                            <Input type="datetime-local" value={isoToInput(track.startsAt)} onChange={event => set('startsAt', inputToIso(event.target.value))} aria-label="Starts (UTC)" />
                        </Labeled>
                        <Labeled label="Ends (UTC)" hint="Empty: no end.">
                            <Input type="datetime-local" value={isoToInput(track.endsAt)} onChange={event => set('endsAt', inputToIso(event.target.value))} aria-label="Ends (UTC)" />
                        </Labeled>
                    </div>
                    <p className="flex items-center gap-2 text-xs text-muted"><Badge tone={status.tone}>{status.label}</Badge>{status.meaning}</p>
                </div>
            </Panel>
            <Panel title="Theme" description="A name the client does not know draws as blue.">
                <div className="flex flex-col gap-3 p-4">
                    <div className="flex flex-wrap gap-2">
                        {THEME_NAMES.map((name) => {
                            const theme = themeOf(name);

                            return (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => set('theme', name)}
                                    aria-pressed={track.theme === name}
                                    className={cx('flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs', track.theme === name ? 'border-accent bg-accent-soft text-accent' : 'border-line hover:bg-subtle')}
                                >
                                    <span className="flex overflow-hidden rounded border border-swatch-edge">
                                        {[ theme.dark, theme.medium, theme.light, theme.active ].map(color => <span key={color} className="size-4" style={{ background: css(color) }} />)}
                                    </span>
                                    {name}
                                </button>
                            );
                        })}
                    </div>
                    <Labeled label="Theme name">
                        <Input value={track.theme} onChange={event => set('theme', event.target.value.trim())} className="w-56 font-mono" aria-label="Theme name" />
                    </Labeled>
                </div>
            </Panel>
            <MenuItemText id={track.id} />
            <Panel title="Premium" className="xl:col-span-2">
                <div className="flex flex-col gap-4 p-4">
                    <Switch
                        label="Sold on this track"
                        checked={!!premium}
                        onChange={value => set('premium', value ? { taskPointsBoost: 1.2, instantPoints: 0, costCredits: 0, costDiamonds: 0 } : null)}
                    />
                    {premium && (
                        <div className="grid gap-3 sm:grid-cols-4">
                            <Labeled label="Points boost" hint={`"${Math.round((premium.taskPointsBoost - 1) * 100)}% faster progression"`}>
                                <Input type="number" min={1} step={0.05} value={premium.taskPointsBoost} onChange={event => set('premium', { ...premium, taskPointsBoost: Math.max(1, Number(event.target.value) || 1) })} className="font-mono" aria-label="Points boost" />
                            </Labeled>
                            <Labeled label="Points at once" hint="Given when bought.">
                                <CountInput wide label="Points at once" min={0} value={premium.instantPoints} onChange={instantPoints => set('premium', { ...premium, instantPoints })} />
                            </Labeled>
                            <Labeled label="Credits">
                                <CountInput wide label="Cost in credits" min={0} value={premium.costCredits} onChange={costCredits => set('premium', { ...premium, costCredits })} />
                            </Labeled>
                            <Labeled label="Diamonds">
                                <CountInput wide label="Cost in diamonds" min={0} value={premium.costDiamonds} onChange={costDiamonds => set('premium', { ...premium, costDiamonds })} />
                            </Labeled>
                        </div>
                    )}
                </div>
            </Panel>
        </div>
    );
};

/**
 * One track's editor. Changes stay here until saved; a save replaces the track whole and sends the
 * tracks again to everyone online (the client rebuilds the window and says "Reward Track updated").
 */
export const TrackEditor = ({ id, isNew, actionTypes, onBack }: { id: string; isNew: boolean; actionTypes: string[]; onBack: () => void }) => {
    const [ tab, toTab ] = usePathTab(TABS.map(x => x.value));
    const { data, error } = useRewardTrack(isNew ? null : id);
    const save = useSaveRewardTrack();
    const remove = useDeleteRewardTrack();
    const saved = useMemo(() => data?.track ?? (isNew ? blankTrack(id) : null), [ data, isNew, id ]);
    const [ draft, setDraft ] = useState<RewardTrack | null>(null);
    // Furni picked here, before the server names them back.
    const [ picked, setPicked ] = useState<Map<string, string>>(new Map());
    const names = useTrackNames([ id ]);
    const gamePreview = useGamePreviewUrl();

    // The client asked for as a track opens: it is there by the time its preview is.
    useWarmClient('rewardtrack');

    const track = draft ?? saved;
    const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);
    const furni = useMemo(() => new Map([ ...(data?.furni ?? []).map(x => [ x.prizeId, x.name ] as const), ...picked ]), [ data, picked ]);

    useEffect(() => {
        if (!dirty) return;

        const warn = (event: BeforeUnloadEvent) => event.preventDefault();

        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [ dirty ]);

    if (toTab)
        return toTab;

    const header = (
        <PageHeader
            title={names.get(id) ?? id}
            description={!isNew && <span className="font-mono">{id}</span>}
            back={{ to: '/reward-tracks', label: 'Reward tracks' }}
            tabs={{ items: TABS.map(x => ({ ...x, to: `/reward-tracks/${encodeURIComponent(id)}/${x.value}` })), value: tab }}
        >
            {!isNew && (
                <Button
                    variant="danger"
                    icon={<Trash2 />}
                    disabled={remove.isPending}
                    onClick={() => ask({ title: `Delete the track ${id}?`, body: 'It goes from everyone online at once. Players\' progress in it is kept, so it comes back if a track of this id is made again.', confirm: 'Delete' }, () => {
                        remove.mutate(id, {
                            onSuccess: () => {
                                toast(`Deleted ${id}.`);
                                onBack();
                            },
                            onError: toastError,
                        });
                    })}
                >
                    Delete
                </Button>
            )}
        </PageHeader>
    );

    if (!track)
        return <>{header}<PageBody>{error ? <ErrorNotice error={error} /> : <Loading />}</PageBody></>;

    const problems = problemsOf(track);
    const change = (next: RewardTrack) => setDraft(next);

    return (
        <>
            {header}
            <PageBody>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone={STATUS[statusOf(track)].tone}>{STATUS[statusOf(track)].label}</Badge>
                    <span>{plural(track.tasks.length, 'task')} · {plural(track.tasks.reduce((sum, x) => sum + x.levels.length, 0), 'level')} · {plural(trackPoints(track), 'point')} to earn · {plural(track.prizes.length, 'prize')}</span>
                </div>
                {data && data.warnings.length > 0 && (
                    <details className="rounded-xl border border-warn-line bg-warn-soft">
                        <summary className="flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm text-warn">
                            <TriangleAlert className="size-4" />
                            {plural(data.warnings.length, 'thing')} this hotel cannot do of the saved track
                        </summary>
                        <ul className="px-4 pb-3 font-mono text-2xs leading-relaxed">
                            {data.warnings.map(x => <li key={x}>{x}</li>)}
                        </ul>
                    </details>
                )}
                {tab === 'settings' && <SettingsTab track={track} onChange={change} />}
                {tab === 'tasks' && <TasksEditor track={track} actionTypes={actionTypes} onChange={change} />}
                {tab === 'prizes' && <PrizesEditor track={track} furni={furni} onPickFurni={(prize, name) => setPicked(previous => new Map(previous).set(prize, name))} onChange={change} />}
                {tab === 'preview' && gamePreview && (
                    <Panel title="As a player sees it">
                        <div className="p-4"><GamePreview track={track} url={gamePreview} /></div>
                    </Panel>
                )}
                {tab === 'preview' && !gamePreview && (
                    <Panel title="As a player sees it" description="Set Turbo:Admin:ClientPreviewUrl (or ClientLoginUrl) to see the game's own window here.">
                        <div className="p-4"><StripPreview track={track} furni={furni} title={names.get(id) ?? null} /></div>
                    </Panel>
                )}
                {(dirty || isNew || save.isError) && (
                    <div className="save-bar">
                        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                            <span className="text-sm">{isNew ? 'A new track, not saved' : 'Changes not saved'}<span className="text-muted max-sm:hidden"> · sent to everyone online when saved</span></span>
                            {problems.length > 0 && <ul className="w-full text-xs text-warn sm:order-last">{problems.map(x => <li key={x}>{x}</li>)}</ul>}
                            {save.error && <div className="w-full sm:order-last"><ErrorNotice error={save.error} /></div>}
                            <span className="ml-auto flex gap-2">
                                {!isNew && <Button variant="ghost" icon={<RotateCcw />} disabled={save.isPending || !dirty} onClick={() => ask({ title: 'Throw away every change not saved?', confirm: 'Discard' }, () => setDraft(null))}>Discard</Button>}
                                <Button
                                    icon={<Save />}
                                    disabled={save.isPending || problems.length > 0 || (!dirty && !isNew)}
                                    onClick={(event) => {
                                        const button = event.currentTarget;

                                        save.mutate(track, {
                                            onSuccess: () => {
                                                celebrate(button);
                                                setDraft(null);
                                                setPicked(new Map());
                                                toast(`Saved ${id}: sent to everyone online.`);
                                            },
                                        });
                                    }}
                                >
                                    {save.isPending ? 'Saving' : 'Save'}
                                </Button>
                            </span>
                        </div>
                    </div>
                )}
            </PageBody>
        </>
    );
};
