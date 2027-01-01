import { useState } from 'react';
import { useNavigate } from 'react-router';

import { issueTicket } from '#/api/players';
import { AuthCard } from '#/components/AuthCard';
import { Button, ErrorNotice } from '#/components/ui';

import { useSession } from './session';

/** Long enough to look around the panel first; it is used up by the login anyway. */
const TICKET_MINUTES = 60;

/** Where the hotel's owner goes once they have their account: into the hotel, or on to the panel. */
export const SetupDone = ({ playerName }: { playerName: string }) => {
    const navigate = useNavigate();
    const playerId = useSession(state => state.session?.player.id);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<unknown>(null);

    const handleEnter = async () => {
        if (playerId === undefined)
            return;

        // Opened by the click itself: a browser blocks a window opened after an answer.
        const client = window.open('', '_blank');

        setError(null);
        setBusy(true);

        try {
            const { loginUrl } = await issueTicket(playerId, TICKET_MINUTES, false);

            if (loginUrl === null)
                throw new Error('The hotel does not know where its client is yet: set Turbo:Admin:ClientLoginUrl on the Settings page.');

            if (client === null)
                window.location.assign(loginUrl);
            else {
                client.opener = null;
                client.location.replace(loginUrl);
            }
        } catch (reason) {
            client?.close();
            setError(reason);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthCard title={`Welcome, ${playerName}`}>
            <div className="space-y-4">
                <p className="text-sm text-muted">
                    The hotel is yours. It has no furniture, clothes or texts until you take them in from Habbo, on the panel&apos;s Sync &amp; publish page.
                </p>
                {error !== null && <ErrorNotice error={error} />}
                <Button className="w-full" onClick={() => navigate('/', { replace: true })}>Open the admin panel</Button>
                <Button variant="secondary" className="w-full" disabled={busy} onClick={() => void handleEnter()}>Enter the hotel</Button>
            </div>
        </AuthCard>
    );
};
