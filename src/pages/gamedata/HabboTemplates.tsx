import { ChevronDown, ChevronRight, Download } from 'lucide-react';
import { useState } from 'react';

import { type HabboClientTemplatesPreview, useAssetJob, useTakeClientTemplates } from '#/api/bundles';
import type { HabboClientRelease } from '#/api/gamedata';
import { ask } from '#/components/confirm';
import { toastError } from '#/components/toast';
import { Badge, type BadgeTone, Button, ErrorNotice, Loading, Panel } from '#/components/ui';
import { plural } from '#/lib/plural';
import { fromNow } from '#/lib/time';

const CHANGES: { name: string; tone: BadgeTone }[] = [ { name: 'add', tone: 'green' }, { name: 'update', tone: 'accent' }, { name: 'remove', tone: 'red' } ];

/**
 * The window templates of Habbo's HTML client (`release`, the one the hotel builds from): the
 * libraries whose templates the hotel lacks, those Habbo changed since the hotel's were built and
 * those the release no longer has. A build leaves the hotel's templates as they are until these
 * are taken in here, which builds them as an asset job; they reach players, and the theme studio,
 * with the next publish. `preview` is undefined while it is worked out.
 */
export const HabboTemplates = ({ release, preview, error, canManage, defaultOpen = false }: { release: HabboClientRelease; preview: HabboClientTemplatesPreview | undefined; error: unknown; canManage: boolean; defaultOpen?: boolean }) => {
    const [ open, setOpen ] = useState(defaultOpen);
    const take = useTakeClientTemplates();
    const { data: job } = useAssetJob();
    const running = job?.status === 'running';
    const items = preview?.items ?? [];
    const count = (change: number) => items.filter(x => x.change === change).length;
    const upToDate = preview !== undefined && items.length === 0;

    const body = [
        `${plural(count(0), 'library')} added, ${count(1)} built again and ${count(2)} removed, from Habbo's ${release.version}.`,
        'Players and the theme studio see them once they are published.',
    ].join(' ');

    return (
        <Panel>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-[1_1_16rem]">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold">Habbo's window templates</h2>
                        {!preview && !error && <Badge>checking</Badge>}
                        {upToDate && <Badge tone="green">up to date</Badge>}
                        {preview && !upToDate && <Badge tone="amber">changes waiting</Badge>}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-2xs text-muted">
                        {release.version} · {preview?.environment ?? 'HTML client'} · found {fromNow(release.downloadedAt)}{preview?.takenVersion ? ` · built from ${preview.takenVersion}` : ''}
                    </div>
                </div>
                {preview && !upToDate && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
                        <span><span className="text-good">+{count(0)}</span> added</span>
                        <span><span className="text-accent">{count(1)}</span> updated</span>
                        {count(2) > 0 && <span><span className="text-bad">-{count(2)}</span> removed</span>}
                    </div>
                )}
                <div className="flex items-center gap-2">
                    {items.length > 0 && (
                        <Button variant="ghost" icon={open ? <ChevronDown /> : <ChevronRight />} onClick={() => setOpen(!open)}>
                            Review
                        </Button>
                    )}
                    {canManage && preview && !upToDate && (
                        <Button
                            icon={<Download />}
                            disabled={take.isPending || running}
                            title={running ? 'Another asset job is running' : undefined}
                            onClick={() => ask({ title: 'Take in Habbo\'s window templates?', body, confirm: 'Take in', danger: false }, () => take.mutate(undefined, { onError: toastError }))}
                        >
                            Take in
                        </Button>
                    )}
                </div>
            </div>
            {error !== null && error !== undefined && <div className="border-t border-line p-4"><ErrorNotice error={error} /></div>}
            {open && items.length > 0 && (
                <ul className="max-h-96 divide-y divide-line overflow-y-auto border-t border-line text-sm">
                    {items.map(item => (
                        <li key={item.library} className="grid gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[5.5rem_minmax(10rem,1fr)]">
                            <span><Badge tone={CHANGES[item.change]?.tone ?? 'neutral'}>{CHANGES[item.change]?.name ?? item.change}</Badge></span>
                            <span className="min-w-0 truncate font-mono text-xs">{item.library}</span>
                        </li>
                    ))}
                </ul>
            )}
            {!preview && !error && <div className="border-t border-line"><Loading /></div>}
        </Panel>
    );
};
