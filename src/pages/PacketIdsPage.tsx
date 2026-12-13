import { KeyRound, Play, Rocket, Save, Shuffle, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

import { CLIENT_UPDATE_SETTINGS, type ClientUpdate, useActivatePacketIds, useClientUpdate, useDeployClient, useDiscardPacketIds, useMakeBuildToken, useRotatePacketIds } from '#/api/clientUpdate';
import { useSaveSetting } from '#/api/settings';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, CopyButton, ErrorNotice, Input, Labeled, Loading, PageBody, PageHeader, Panel, SuccessNotice, WarningNotice } from '#/components/ui';
import { formatClock } from '#/lib/time';

const SECOND_MS = 1000;

/** The seconds left until a moment, counted down on the viewer's clock. */
const useSecondsUntil = (at: string | null) => {
    const [ now, setNow ] = useState(() => Date.now());

    useEffect(() => {
        if (!at)
            return;

        const timer = setInterval(() => setNow(Date.now()), SECOND_MS);

        return () => clearInterval(timer);
    }, [ at ]);

    return at ? Math.max(0, Math.ceil((new Date(at).getTime() - now) / SECOND_MS)) : null;
};

/**
 * The deploy address, a secret: whether it is set, and a field for a new one. The value is
 * never shown; it is saved through the settings API like any other setting.
 */
const SecretField = ({ label, hint, path, set, placeholder, disabled }: { label: string; hint: string; path: string; set: boolean; placeholder: string; disabled: boolean }) => {
    const save = useSaveSetting();
    const queryRefresh = useClientUpdate().refetch;
    const [ text, setText ] = useState('');

    const submit = (event: FormEvent) => {
        event.preventDefault();

        save.mutate({ path, value: JSON.stringify(text.trim()) }, {
            onSuccess: () => {
                setText('');
                toast(`Saved the ${label.toLowerCase()}.`);
                void queryRefresh();
            },
            onError: toastError,
        });
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-2">
            <Labeled label={label} hint={hint}>
                <div className="flex flex-wrap items-center gap-2">
                    <Input
                        type="password"
                        autoComplete="off"
                        value={text}
                        placeholder={set ? 'A new value; the old one is never shown' : placeholder}
                        disabled={disabled || save.isPending}
                        onChange={event => setText(event.target.value)}
                        className="min-w-0 flex-1"
                    />
                    <Badge tone={set ? 'green' : 'neutral'}>{set ? 'Set' : 'Not set'}</Badge>
                    <Button type="submit" variant="secondary" icon={<Save />} disabled={disabled || save.isPending || text.trim() === ''}>Save</Button>
                </div>
            </Labeled>
        </form>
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
        <Labeled label="Build token" hint="The client's build sends it as TURBO_BUILD_TOKEN, from its .env. It never goes into the client players download." group>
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

/** What is waiting, and what to do about it. */
const Pending = ({ status, busy, onDeploy, onActivate, onDiscard }: { status: ClientUpdate; busy: boolean; onDeploy: () => void; onActivate: () => void; onDiscard: () => void }) => {
    const seconds = useSecondsUntil(status.activatesAtUtc);

    if (!status.pendingRevision)
        return <p className="p-4 text-sm text-muted">No new ids are waiting. Rotate to make some.</p>;

    return (
        <div className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-muted">Waiting</span>
                <span className="font-mono">{status.pendingRevision}</span>
            </div>
            {status.activatesAtUtc !== null && (
                <WarningNotice>
                    Players have been told. The new ids are spoken at {formatClock(status.activatesAtUtc)}
                    {seconds !== null && seconds > 0 ? `, in ${seconds} s` : ''}
                    ; everyone is disconnected then and their client loads again.
                </WarningNotice>
            )}
            {status.activatesAtUtc === null && (
                <p className="text-sm text-muted">
                    A client build now gets these ids. When the build reports it is finished, players are warned and the server starts speaking them. A host that builds without reporting back needs Activate once the new client is in place.
                </p>
            )}
            {status.canManage && status.activatesAtUtc === null && (
                <div className="flex flex-wrap items-center gap-2">
                    <Button icon={<Rocket />} disabled={busy || !status.deployConfigured} title={status.deployConfigured ? undefined : 'Set a deploy address first'} onClick={onDeploy}>Start the client build</Button>
                    <Button variant="secondary" icon={<Play />} disabled={busy} onClick={onActivate}>Activate</Button>
                    <Button variant="secondary" icon={<Trash2 />} disabled={busy} onClick={onDiscard}>Discard</Button>
                </div>
            )}
        </div>
    );
};

/**
 * The hotel's packet ids: the revision the server speaks, rotating them all, and getting a
 * client built with the new ones in front of players. Rotated ids wait; the client build fetches
 * them with the build token and reports back, and only then does the server change over, after
 * warning everyone online. Seen with `admin.settings.view`, changed with `settings.manage`.
 */
export const PacketIdsPage = () => {
    const update = useClientUpdate();
    const rotate = useRotatePacketIds();
    const deploy = useDeployClient();
    const activate = useActivatePacketIds();
    const discard = useDiscardPacketIds();
    const status = update.data;
    const busy = rotate.isPending || deploy.isPending || activate.isPending || discard.isPending;
    const canManage = status?.canManage ?? false;

    const doRotate = () => {
        ask({
            title: status?.pendingRevision ? 'Rotate again?' : 'Rotate every packet id?',
            body: status?.pendingRevision
                ? 'The ids waiting now are replaced. A client already built with them will not be let in once the newer ones are spoken.'
                : 'Nothing changes for players yet: the new ids wait until a client built with them is in place.',
            confirm: 'Rotate',
        }, () => rotate.mutate(undefined, {
            onSuccess: next => toast(`New ids are waiting as ${next.pendingRevision ?? 'a new revision'}.`),
            onError: toastError,
        }));
    };

    const doDeploy = () => deploy.mutate(undefined, {
        onSuccess: () => toast('The deploy address took the call. The server changes over when the build reports back.'),
        onError: toastError,
    });

    const doActivate = () => {
        ask({
            title: 'Change over to the new ids?',
            body: 'Players are warned, then everyone is disconnected and the server speaks the new ids. A client that was not built with them cannot connect afterwards.',
            confirm: 'Activate',
        }, () => activate.mutate(undefined, {
            onSuccess: () => toast('Players are being warned.'),
            onError: toastError,
        }));
    };

    const doDiscard = () => {
        ask({ title: 'Discard the waiting ids?', body: 'The server keeps the ids it speaks now. A client already built with the waiting ones will not be let in.', confirm: 'Discard' }, () => discard.mutate(undefined, {
            onSuccess: () => toast('Discarded the waiting ids.'),
            onError: toastError,
        }));
    };

    return (
        <>
            <PageHeader title="Packet ids" />
            <PageBody>
                {update.error && <ErrorNotice error={update.error} />}
                {update.isPending && <Loading />}
                {status && (
                    <>
                        <Panel
                            title="Revision"
                            description="Every packet has a name; the id it travels under comes from the hotel's manifest. A client says the manifest's revision in its hello, and one built with other ids is turned away."
                            actions={canManage && (
                                <Button icon={<Shuffle />} disabled={busy || status.activatesAtUtc !== null} onClick={doRotate}>
                                    {rotate.isPending ? 'Rotating…' : 'Rotate ids'}
                                </Button>
                            )}
                        >
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm">
                                <span className="text-muted">Spoken now</span>
                                <span className="font-mono">{status.revision}</span>
                            </div>
                        </Panel>

                        <Panel title="Waiting for a client">
                            <Pending status={status} busy={busy} onDeploy={doDeploy} onActivate={doActivate} onDiscard={doDiscard} />
                        </Panel>

                        <Panel
                            title="Client build"
                            description="How a client build gets the ids and how the server starts one. The reload warning, the deploy method and its timeout are under Settings, in Turbo:ClientUpdate."
                        >
                            <div className="flex flex-col gap-4 p-4">
                                {status.buildTokenConfigured
                                    ? <SuccessNotice>A client build can fetch the ids from /api/admin/client-build/manifest with the build token.</SuccessNotice>
                                    : <WarningNotice>No build token is set, so no client build can fetch the ids: the client is built with the ids committed in its repository.</WarningNotice>}
                                <BuildToken set={status.buildTokenConfigured} disabled={!canManage} />
                                <SecretField
                                    label="Deploy address"
                                    hint="The server calls it to start a client build: a deploy hook of your host. Only the server ever sees it."
                                    path={CLIENT_UPDATE_SETTINGS.deployUrl}
                                    set={status.deployConfigured}
                                    placeholder="https://…"
                                    disabled={!canManage}
                                />
                            </div>
                        </Panel>
                    </>
                )}
            </PageBody>
        </>
    );
};
