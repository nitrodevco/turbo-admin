import { useEffect, useState } from 'react';

import type { RewardTrack } from '#/api/rewardTracks';
import { Input, Labeled, Switch } from '#/components/ui';
import { useClientFrame } from '#/preview/clientFrame';

import { rewardTracksMessage } from './model';

/** `reward_track_main_xml`'s size; the frame is a little larger, as the window is centred in it. */
const FRAME_WIDTH = 1120;
const FRAME_HEIGHT = 740;

/** Edits are sent once typing pauses, as the client builds the window again for each. */
const SEND_DELAY_MS = 150;

type HostMessage = { event: 'shown' | 'error'; message?: string };

/**
 * The track's window as the game draws it: the client's own preview host in a frame, sent the
 * draft - unsaved edits included - as the `RewardTracks` message a player with these points would
 * get. The client only listens to the origins its `preview.allowed_origins` names, so until the
 * hotel names the panel's there, the frame stays on the client's loading screen.
 */
export const GamePreview = ({ track, url }: { track: RewardTrack; url: string }) => {
    const [ error, setError ] = useState<string | null>(null);
    const [ points, setPoints ] = useState(0);
    const [ premium, setPremium ] = useState(false);
    // The client kept for track windows: loaded once a session, so only the first track opened waits for it.
    const { slot, ready, post } = useClientFrame<HostMessage>('rewardtrack', url, 'The track\'s window in the game', data => setError((data.event === 'error') ? (data.message ?? 'error') : null));

    useEffect(() => {
        if (!ready) return;

        const timer = window.setTimeout(() => post({ data: rewardTracksMessage(track, points, premium), trackId: track.id }), SEND_DELAY_MS);

        return () => window.clearTimeout(timer);
    }, [ ready, post, track, points, premium ]);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-4">
                <Labeled label="Player's points">
                    <Input type="number" min={0} value={points} onChange={event => setPoints(Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="w-32 font-mono" aria-label="Player's points" />
                </Labeled>
                {track.premium && <Switch label="Premium bought" checked={premium} onChange={setPremium} />}
                <span className="ml-auto text-xs text-muted">{!ready ? 'Waiting for the client' : error ? `The client could not show it: ${error}` : 'The game\'s own window'}</span>
            </div>
            <div className="overflow-auto rounded-xl border border-line bg-black">
                <div ref={slot} style={{ width: FRAME_WIDTH, height: FRAME_HEIGHT }} />
            </div>
        </div>
    );
};
