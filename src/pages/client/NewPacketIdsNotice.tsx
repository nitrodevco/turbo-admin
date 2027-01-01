import type { ClientOverview } from '#/api/clientReleases';
import { WarningNotice } from '#/components/ui';

/** What players notice of a deploy. */
export const NewPacketIdsNotice = ({ client }: { client: ClientOverview }) => (client.shuffleOnRelease
    ? (
            <WarningNotice>
                {client.encrypts ? 'The client and the hotel get new packet ids and a new encryption key.' : 'The client and the hotel get new packet ids.'}
                {' Everyone online is warned, then disconnected, and their client loads again.'}
            </WarningNotice>
        )
    : <p className="text-sm text-muted">The packet ids stay, so nobody is disconnected. Players have it the next time they load the client.</p>);
