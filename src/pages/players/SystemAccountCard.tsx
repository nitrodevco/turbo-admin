import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type PlayerDetailResponse, setSystemAccount } from '#/api/players';
import { ErrorNotice, Panel, Switch } from '#/components/ui';

/**
 * Whether the player is a system account, one the hotel or a plugin acts as (a host, an owner of
 * public rooms), and marking them one or a person again, for staff with `admin.players.system`.
 * Staff without it see the card only on an account that is one.
 */
export const SystemAccountCard = ({ player, canMark }: { player: PlayerDetailResponse; canMark: boolean }) => {
    const queryClient = useQueryClient();
    const mark = useMutation({
        mutationFn: (systemAccount: boolean) => setSystemAccount(player.id, systemAccount),
        onSettled: () => void queryClient.invalidateQueries({ queryKey: [ 'player', player.id ] }),
    });

    return (
        <Panel title="System account" description="An account the hotel or a plugin acts as. Players don't see it in the online count, the friend search or the leaderboards.">
            <div className="px-4 py-2">
                {canMark
                    ? <Switch label={`${player.name} is a system account`} checked={player.isSystemAccount} disabled={mark.isPending} onChange={checked => mark.mutate(checked)} />
                    : <p className="py-1 text-sm">{player.name} is a system account.</p>}
            </div>
            {mark.error && <div className="px-4 pb-3"><ErrorNotice error={mark.error} /></div>}
        </Panel>
    );
};
