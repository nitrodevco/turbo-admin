import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { ApiError, post } from '#/api/client';
import type { SessionResponse, SetupInfoResponse } from '#/api/types';
import { AuthCard } from '#/components/AuthCard';
import { Button, ErrorNotice, Field, WarningNotice } from '#/components/ui';

import { toSession, useSession } from './session';
import { SetupDone } from './SetupDone';
import { type Ceremony, createPasskey, passkeysSupported } from './webauthn';

/** What a device is likely called, as a starting name for its passkey. */
const guessDeviceName = () => {
    const agent = navigator.userAgent;

    if (/iPhone/.test(agent))
        return 'iPhone';

    if (/iPad/.test(agent))
        return 'iPad';

    if (/Android/.test(agent))
        return 'Android phone';

    if (/Mac OS X/.test(agent))
        return 'Mac';

    if (/Windows/.test(agent))
        return 'Windows PC';

    return 'This device';
};

/**
 * Where a setup link lands (`/setup#token=...`): the player makes the passkey they will sign in
 * with, from any browser, and is signed in. The token is read once and taken out of the address
 * bar; finishing spends it, and replaces any passkeys the player had. A player with no Discord
 * account linked may give theirs, to sign in to the hotel itself with. On the link the server's
 * own setup hands out they pick their username too, which makes them the hotel's owner.
 */
export const SetupPage = () => {
    const navigate = useNavigate();
    const signIn = useSession(state => state.signIn);
    const [ token ] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
    const [ info, setInfo ] = useState<SetupInfoResponse | null>(null);
    const [ name, setName ] = useState('');
    /** The name they picked that a player of the hotel has, who may be them. */
    const [ taken, setTaken ] = useState<string | null>(null);
    const [ isOwner, setIsOwner ] = useState(false);
    const [ isDone, setIsDone ] = useState(false);
    const [ deviceName, setDeviceName ] = useState(guessDeviceName);
    const [ discordId, setDiscordId ] = useState('');
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<unknown>(token === null ? new Error('This page needs a setup link. Ask an admin for one.') : null);

    useEffect(() => {
        if (token === null)
            return;

        window.history.replaceState(null, '', window.location.pathname);

        post<SetupInfoResponse>('/setup/info', { token })
            .then((answer) => {
                setInfo(answer);
                setIsOwner(answer.needsAccount);
            })
            .catch(setError);
    }, [ token ]);

    const title = () => {
        if (isOwner)
            return 'Create your account';

        return info?.replacesExisting ? 'Replace your passkey' : 'Set up your passkey';
    };

    const submitLabel = () => {
        if (busy)
            return 'Waiting for your passkey…';

        if (taken !== null)
            return `I am ${taken}`;

        return isOwner ? 'Create account' : 'Create passkey and sign in';
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();

        if (token === null || info === null)
            return;

        setError(null);
        setBusy(true);

        try {
            if (info.needsAccount) {
                try {
                    setInfo(await post<SetupInfoResponse>('/setup/account', { token, name: name.trim(), isExisting: taken !== null }));
                    setTaken(null);
                } catch (reason) {
                    if (!(reason instanceof ApiError) || reason.status !== 409)
                        throw reason;

                    setTaken(name.trim());
                    setBusy(false);

                    return;
                }
            }

            const discord = discordId.trim() || null;
            const ceremony = await post<Ceremony<Record<string, unknown>>>('/setup/passkey', { token, discordId: discord });
            const credential = await createPasskey(ceremony.options);
            const response = await post<SessionResponse>('/setup/complete', {
                token,
                ceremonyId: ceremony.ceremonyId,
                credential,
                passkeyName: deviceName,
                discordId: discord,
            });

            signIn(toSession(response));

            if (isOwner)
                setIsDone(true);
            else
                navigate('/', { replace: true });
        } catch (reason) {
            setError(reason);
            setBusy(false);
        }
    };

    if (isDone && info)
        return <SetupDone playerName={info.playerName} />;

    return (
        <AuthCard title={title()}>
            {error !== null && <div className="mb-4"><ErrorNotice error={error} /></div>}
            {info && (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {isOwner && (
                        <p className="text-sm text-muted">
                            You own this hotel, so your account has every permission in it.
                        </p>
                    )}
                    <p className="text-sm text-muted">
                        You will sign in
                        {' '}
                        {!info.needsAccount && (
                            <>
                                as
                                {' '}
                                <strong className="text-ink">{info.playerName}</strong>
                                {' '}
                            </>
                        )}
                        with a passkey, and nothing else: Face ID, Touch ID, Windows Hello, your phone or a security key.
                    </p>
                    {info.needsAccount && (
                        <Field
                            label="Username"
                            name="username"
                            value={name}
                            onChange={(event) => {
                                setName(event.target.value);
                                setTaken(null);
                            }}
                            autoComplete="off"
                            autoFocus
                            required
                            hint="Who you are in the hotel."
                        />
                    )}
                    {taken !== null && (
                        <WarningNotice>
                            The hotel already has a player called
                            {' '}
                            <strong>{taken}</strong>
                            . If that is you, go on and they become the owner. If not, pick another username.
                        </WarningNotice>
                    )}
                    {info.replacesExisting && (
                        <WarningNotice>
                            This removes all your current passkeys. Only the one you make now will sign you in.
                        </WarningNotice>
                    )}
                    {!passkeysSupported() && <ErrorNotice error={new Error('This browser cannot make passkeys. Open the link in another browser.')} />}
                    <Field
                        label="Name for this passkey"
                        name="device"
                        value={deviceName}
                        onChange={event => setDeviceName(event.target.value)}
                        maxLength={64}
                    />
                    {/* A server from before it answers nothing here, and would drop the id unsaid. */}
                    {info.discordLinked === false && (
                        <Field
                            label="Your Discord user ID (optional)"
                            name="discord"
                            value={discordId}
                            onChange={event => setDiscordId(event.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="123456789012345678"
                            hint="Signs you in to the hotel with Discord as this player. In Discord, turn on Settings > Advanced > Developer Mode, then right-click your name and pick Copy User ID."
                        />
                    )}
                    <Button type="submit" className="w-full" disabled={busy || !passkeysSupported()}>
                        {submitLabel()}
                    </Button>
                </form>
            )}
            {!info && error === null && <p className="text-sm text-muted">Checking your setup link…</p>}
        </AuthCard>
    );
};
