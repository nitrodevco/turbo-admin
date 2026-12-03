import { ArrowRight, Check, CloudDownload, Plus, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { type AssetJob, useAssetJob, useTargets } from '#/api/bundles';
import { Badge, type BadgeTone, Button, ButtonLink, IconTile } from '#/components/ui';
import { plural } from '#/lib/plural';
import { usePublishTo } from '#/pages/assets/publishTo';

/** A job's progress, as a step shows it while it runs. */
const progressOf = (job: AssetJob) =>
    job.total > 0 ? `${job.done.toLocaleString()} / ${job.total.toLocaleString()}` : 'starting';

/** One of the two steps: its number (a tick once nothing waits), its name, where it goes, what waits and what it does. */
const Step = ({ number, title, to, done, badge, tone, children, action }: {
    number: number;
    title: string;
    to: string;
    done: boolean;
    badge: string | null;
    tone: BadgeTone;
    children: ReactNode;
    action?: ReactNode;
}) => (
    <section className="card flex min-w-0 items-start gap-3 px-4 py-3">
        <IconTile small tone={done ? 'good' : tone === 'amber' ? 'warn' : tone === 'neutral' ? 'muted' : 'accent'} className="mt-0.5 text-sm font-semibold tabular-nums">
            {done ? <Check /> : number}
        </IconTile>
        <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link to={to} className="text-sm font-semibold hover:underline">{title}</Link>
                {badge && <Badge tone={tone}>{badge}</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-muted">{children}</p>
        </div>
        {action && <div className="shrink-0 self-center">{action}</div>}
    </section>
);

/**
 * The two steps that bring what Habbo has (or what staff upload) to players, over every tab of
 * Sync & publish: taking it in, which puts it on this server only, then publishing, which sends
 * it to where players' clients load it. Each says what waits and goes to its tab; publishing to
 * the only target starts from here, after the same question its card asks. `waiting` is what
 * Habbo has that the hotel hasn't taken in, null while that is worked out.
 */
export const PublishSteps = ({ waiting, tab, canManage }: { waiting: number | null; tab: string; canManage: boolean }) => {
    const { data: targets } = useTargets();
    const { data: job } = useAssetJob();
    const publish = usePublishTo();
    const running = job?.status === 'running' ? job : null;
    const syncing = running?.kind === 'sync' ? running : null;
    const publishing = running?.kind === 'publish' ? running : null;
    const items = targets?.items ?? [];
    const behind = items.filter(x => x.pending > 0);
    const unpublished = behind.reduce((most, x) => Math.max(most, x.pending), 0);
    const only = items.length === 1 ? items[0]! : null;
    const names = behind.map(x => x.name).join(', ');

    // On Publish itself each target's card publishes, with its own switches.
    const publishAction = tab === 'publish' || !canManage
        ? undefined
        : publishing
            ? <Button icon={<Send />} disabled>Publishing</Button>
            : only && only.pending > 0
                ? <Button icon={<Send />} disabled={running !== null || publish.isPending} onClick={() => publish.confirm(only, false)}>Publish</Button>
                : items.length === 0 || behind.length > 0
                    ? <ButtonLink to="/gamedata/updates/publish" icon={items.length === 0 ? <Plus /> : <ArrowRight />}>{items.length === 0 ? 'Add a target' : 'Choose a target'}</ButtonLink>
                    : undefined;

    return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch">
            <Step
                number={1}
                title="Take in from Habbo"
                to="/gamedata/updates/waiting"
                done={!syncing && waiting === 0}
                badge={syncing ? `syncing ${progressOf(syncing)}` : waiting === null ? null : waiting > 0 ? `${waiting.toLocaleString()} waiting` : 'nothing waiting'}
                tone={syncing ? 'accent' : waiting === null ? 'neutral' : waiting > 0 ? 'amber' : 'green'}
                action={tab !== 'waiting' && !syncing && waiting ? <ButtonLink to="/gamedata/updates/waiting" icon={<CloudDownload />}>Review</ButtonLink> : undefined}
            >
                Downloads what Habbo has to this server. Players don't get it yet.
            </Step>
            <ArrowRight aria-hidden className="size-4 self-center text-muted max-md:hidden" />
            <Step
                number={2}
                title="Publish to players"
                to="/gamedata/updates/publish"
                done={!!targets && items.length > 0 && behind.length === 0 && !publishing}
                badge={publishing ? `publishing ${progressOf(publishing)}` : !targets ? null : items.length === 0 ? 'no target' : unpublished > 0 ? `${plural(unpublished, 'file')} not published` : 'up to date'}
                tone={publishing ? 'accent' : !targets ? 'neutral' : unpublished > 0 || items.length === 0 ? 'amber' : 'green'}
                action={publishAction}
            >
                {!targets
                    ? 'Sends this server\'s files to where players\' clients load them.'
                    : items.length === 0
                        ? 'No publish target yet: add the folder or server players\' clients load their files from.'
                        : unpublished > 0
                            ? `Taken in and uploaded files are on this server only. Players can't load them until they are published to ${names}.`
                            : `${items.length === 1 ? only!.name : 'Every target'} has everything players load.`}
            </Step>
        </div>
    );
};
