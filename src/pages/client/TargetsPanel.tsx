import { ExternalLink, KeyRound, Pencil, Plug, Plus, Trash2 } from 'lucide-react';

import { type ClientOverview, type ClientTarget, useDeleteClientTarget, useForgetClientHostKey, useSaveClientTarget, useTestClientTarget } from '#/api/clientReleases';
import { addressOf, PROTOCOLS } from '#/api/targets';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, EmptyState, ErrorNotice, IconButton, Panel, SuccessNotice } from '#/components/ui';
import { TargetForm, type TargetWords } from '#/pages/assets/TargetForm';

const WORDS: TargetWords = {
    name: 'Play',
    host: 'play.example.com',
    remotePath: '/var/www/play',
    folder: 'D:\\www\\play',
    remoteHint: 'The site\'s document root: index.html goes straight into it.',
    folderHint: 'A folder on this server that your web server serves: index.html goes straight into it.',
    publicUrl: 'https://play.example.com',
    publicUrlHint: 'The address players open. A deploy looks there to see that the client loads; without it nothing is checked.',
};

const TargetCard = ({ target, revision, canManage, busy, onEdit }: { target: ClientTarget; revision: string; canManage: boolean; busy: boolean; onEdit: () => void }) => {
    const test = useTestClientTarget();
    const remove = useDeleteClientTarget();
    const forget = useForgetClientHostKey();
    const protocol = PROTOCOLS.find(x => x.value === target.protocol)?.label ?? target.protocol;

    return (
        <section className="card flex min-w-0 flex-col">
            <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold">{target.name}</h2>
                        <Badge tone="accent">{protocol}</Badge>
                        {target.publishedAt === null
                            ? <Badge>nothing published</Badge>
                            : target.revision === revision ? <Badge tone="green">live</Badge> : <Badge tone="red">other packet ids</Badge>}
                    </div>
                    <p className="mt-1 truncate font-mono text-xs text-muted" title={addressOf(target)}>{addressOf(target)}</p>
                </div>
                {canManage && (
                    <div className="-mr-1.5 flex shrink-0 items-center">
                        <IconButton label="Edit" icon={<Pencil />} disabled={busy} onClick={onEdit} />
                        <IconButton
                            label="Delete"
                            tone="bad"
                            icon={<Trash2 />}
                            disabled={busy || remove.isPending}
                            onClick={() => ask(
                                `Delete the target ${target.name}? The client published there stays, but is not changed any more: once the packet ids change it can't connect.`,
                                () => remove.mutate(target.id, { onSuccess: () => toast(`Deleted ${target.name}.`), onError: toastError }),
                            )}
                        />
                    </div>
                )}
            </header>

            <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 px-4 py-3 text-ui sm:grid-cols-[7rem_minmax(0,1fr)]">
                <dt className="text-muted">Public URL</dt>
                <dd className="min-w-0 truncate font-mono text-xs max-sm:-mt-1.5">
                    {target.publicUrl
                        ? (
                                <a href={target.publicUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-accent hover:underline">
                                    <span className="truncate">{target.publicUrl}</span>
                                    <ExternalLink className="size-3 shrink-0" />
                                </a>
                            )
                        : <span className="font-sans text-warn">none: a deploy can&apos;t see whether the client loads</span>}
                </dd>
                <dt className="text-muted">Last deploy</dt>
                <dd className="min-w-0 max-sm:-mt-1.5">{target.publishedAt ? <Ago at={target.publishedAt} /> : <span className="text-muted">Never</span>}</dd>
                {target.cloudflareZoneId && (
                    <>
                        <dt className="text-muted">Cloudflare</dt>
                        <dd className="min-w-0 truncate font-mono text-xs max-sm:-mt-1.5">
                            {target.hasCloudflareToken ? `purges zone ${target.cloudflareZoneId}` : <span className="text-warn">{`zone ${target.cloudflareZoneId}, no token: nothing is purged`}</span>}
                        </dd>
                    </>
                )}
                {target.protocol === 'sftp' && (
                    <>
                        <dt className="text-muted">Host key</dt>
                        <dd className="flex min-w-0 items-center gap-2 max-sm:-mt-1.5">
                            <span className="min-w-0 truncate font-mono text-xs" title={target.hostKey ?? undefined}>{target.hostKey ?? <span className="text-muted">trusted on first connection</span>}</span>
                            {target.hostKey && canManage && (
                                <Button
                                    variant="ghost"
                                    icon={<KeyRound />}
                                    small
                                    className="shrink-0"
                                    disabled={forget.isPending}
                                    onClick={() => ask(
                                        `Forget the host key of ${target.name}? The next connection trusts whatever key the server shows. Do it only when you know the server's key changed.`,
                                        () => forget.mutate(target.id, { onSuccess: () => toast('Forgot the host key.'), onError: toastError }),
                                    )}
                                >
                                    Forget
                                </Button>
                            )}
                        </dd>
                    </>
                )}
            </dl>

            {(test.data || test.error) && (
                <div className="px-4 pb-3">
                    {test.error && <ErrorNotice error={test.error} />}
                    {test.data && (test.data.ok ? <SuccessNotice>{test.data.message}</SuccessNotice> : <ErrorNotice error={new Error(test.data.message)} />)}
                </div>
            )}

            {canManage && (
                <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
                    <Button variant="secondary" icon={<Plug />} disabled={test.isPending} onClick={() => test.mutate(target.id)}>
                        {test.isPending ? 'Testing' : 'Test'}
                    </Button>
                </footer>
            )}
        </section>
    );
};

/** Where the client is published to. `editing` is the target whose form is open, or a new one's. */
export const TargetsPanel = ({ client, editing, onEdit }: { client: ClientOverview; editing: ClientTarget | 'new' | null; onEdit: (target: ClientTarget | 'new' | null) => void }) => {
    const save = useSaveClientTarget();
    const busy = client.job?.status === 'running';

    return (
        <>
            <Panel
                title="Targets"
                description="Where players load the client from. A deploy puts the same client at every one of them, or at none."
                actions={client.canManage && <Button icon={<Plus />} onClick={() => onEdit('new')}>Add a target</Button>}
            >
                {client.targets.length === 0 && <EmptyState>No targets yet. Add the folder your web server serves the client from, or a web host over SFTP, FTPS or FTP.</EmptyState>}
                {client.targets.length > 0 && (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:p-4 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
                        {client.targets.map(target => (
                            <TargetCard key={target.id} target={target} revision={client.revision} canManage={client.canManage} busy={busy} onEdit={() => onEdit(target)} />
                        ))}
                    </div>
                )}
            </Panel>

            {editing && <TargetForm target={editing === 'new' ? null : editing} words={WORDS} save={save} onClose={() => onEdit(null)} />}
        </>
    );
};
