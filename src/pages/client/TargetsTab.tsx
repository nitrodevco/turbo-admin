import { ExternalLink, KeyRound, Pencil, Plug, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { CLIENT_SETTINGS, type ClientOverview, type ClientTarget, useDeleteClientTarget, useForgetClientHostKey, useMakeBuildToken, useSaveClientTarget, useTestClientTarget } from '#/api/clientReleases';
import { addressOf, PROTOCOLS } from '#/api/targets';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, CopyButton, EmptyState, ErrorNotice, IconButton, Input, Labeled, Panel, SuccessNotice, WarningNotice } from '#/components/ui';
import { TargetForm, type TargetWords } from '#/pages/assets/TargetForm';

import { ShuffleAhead, WaitingIds } from './NewPacketIds';
import { publishingOf } from './publishing';
import { SecretSetting, SettingSwitch } from './settings';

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

/**
 * The build token: whether the hotel has one, and a button that has the hotel make a new one.
 * The token is shown here once, from the answer, and kept nowhere: leaving the page, or Done,
 * and it cannot be read again, only replaced.
 */
const BuildToken = ({ set, disabled }: { set: boolean; disabled: boolean }) => {
    const make = useMakeBuildToken();
    const [ token, setToken ] = useState<string | null>(null);

    const generate = () => make.mutate(undefined, {
        onSuccess: made => setToken(made.token),
        onError: toastError,
    });

    const doGenerate = () => {
        if (!set) {
            generate();

            return;
        }

        ask({
            title: 'Replace the build token?',
            body: 'The token in use now stops working at once: client builds fail until their TURBO_BUILD_TOKEN is the new one.',
            confirm: 'Generate',
        }, generate);
    };

    return (
        <Labeled label="Build token" hint="A client build signs in with it (TURBO_BUILD_TOKEN, in its .env) to send a release or to read the packet ids. Keep it like a password." group>
            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={set ? 'green' : 'neutral'}>{set ? 'Set' : 'Not set'}</Badge>
                    <Button variant="secondary" icon={<KeyRound />} disabled={disabled || make.isPending} onClick={doGenerate}>
                        {make.isPending ? 'Generating…' : set ? 'Generate a new build token' : 'Generate a build token'}
                    </Button>
                </div>
                {token !== null && (
                    <>
                        <WarningNotice>Copy the token now. It is shown this once and cannot be read again, only replaced.</WarningNotice>
                        <div className="flex flex-wrap items-center gap-2">
                            <Input readOnly value={token} aria-label="The new build token" onFocus={event => event.target.select()} className="min-w-0 flex-1 font-mono" />
                            <CopyButton text={token}>Copy</CopyButton>
                            <Button variant="secondary" onClick={() => setToken(null)}>Done</Button>
                        </div>
                    </>
                )}
            </div>
        </Labeled>
    );
};

/** Where the client is published to, and what a build made somewhere else needs, its new packet ids among it. */
export const TargetsTab = ({ client }: { client: ClientOverview }) => {
    const [ editing, setEditing ] = useState<ClientTarget | 'new' | null>(null);
    const save = useSaveClientTarget();
    const busy = client.job?.status === 'running';
    // A hotel that publishes its own client has new ids with a deploy.
    const elsewhere = client.targets.length === 0 || publishingOf(client) === 'hook';

    return (
        <>
            <Panel
                title="Targets"
                description="Where players load the client from. A deploy puts the same client at every one of them, or at none."
                actions={client.canManage && <Button icon={<Plus />} onClick={() => setEditing('new')}>Add a target</Button>}
            >
                {client.targets.length === 0 && <EmptyState>No targets yet. Add the folder your web server serves the client from, or a web host over SFTP, FTPS or FTP.</EmptyState>}
                {client.targets.length > 0 && (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:p-4 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
                        {client.targets.map(target => (
                            <TargetCard key={target.id} target={target} revision={client.revision} canManage={client.canManage} busy={busy} onEdit={() => setEditing(target)} />
                        ))}
                    </div>
                )}
            </Panel>

            {client.pendingRevision !== null && <WaitingIds client={client} />}

            <Panel title="Client builds" description="For a client that is built by a machine of its own, such as a CI job or a static host.">
                <div className="flex flex-col gap-4 p-4">
                    <BuildToken set={client.buildTokenConfigured} disabled={!client.canManage} />
                    <SettingSwitch
                        label="Deploy what a build sends"
                        hint="A release a build sends (yarn client:send) goes live by itself. Whoever has the build token then decides what players run."
                        path={CLIENT_SETTINGS.deployOnArrival}
                        checked={client.deployOnArrival}
                        disabled={!client.canManage}
                    />
                    <SecretSetting
                        label="Build hook"
                        hint="Only for a client the hotel can't publish itself: the address its host gives to build and publish it. The server calls it when the packet ids change."
                        path={CLIENT_SETTINGS.hook}
                        set={client.hookConfigured}
                        placeholder="https://…"
                        disabled={!client.canManage}
                    />
                    {elsewhere && <ShuffleAhead client={client} />}
                </div>
            </Panel>

            {editing && <TargetForm target={editing === 'new' ? null : editing} words={WORDS} save={save} onClose={() => setEditing(null)} />}
        </>
    );
};
