import type { ClientOverview } from '#/api/clientReleases';
import { Checkbox, WarningNotice } from '#/components/ui';

/** Whether a deploy draws new packet ids and a new key, and what players notice of it. */
export const ShuffleChoice = ({ client, shuffle, onChange }: { client: ClientOverview; shuffle: boolean; onChange: (shuffle: boolean) => void }) => (
    <>
        <Checkbox
            label="Shuffle"
            hint={client.encrypts ? 'Every packet gets a new random id, and the hotel a new encryption key.' : 'Every packet gets a new random id.'}
            checked={shuffle}
            onChange={onChange}
        />
        {shuffle || client.pendingRevision !== null
            ? (
                    <WarningNotice>
                        {shuffle ? '' : 'Shuffled ids are waiting, and go live with it. '}
                        Everyone online is warned, then disconnected, and their client loads again.
                    </WarningNotice>
                )
            : <p className="text-sm text-muted">Nobody is disconnected. Players have it the next time they load the client.</p>}
    </>
);
