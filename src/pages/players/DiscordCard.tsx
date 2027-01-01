import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, Unlink } from 'lucide-react';

import { endSiteSessions, type PlayerDiscordInfo, unlinkDiscord } from '#/api/players';
import { ask } from '#/components/confirm';
import { Button, ErrorNotice, Kv, Panel } from '#/components/ui';
import { plural } from '#/lib/plural';
import { formatDateTime } from '#/lib/time';

/**
 * The Discord account a player signs in to the public site with, and what staff with
 * `admin.accounts.manage` can do about it: sign them out of the site everywhere, or unlink the
 * account, which also signs them out and lets that Discord account sign up afresh. Neither touches
 * a game session or a login ticket.
 */
export const DiscordCard = ({ playerId, playerName, discord, canManage }: { playerId: number; playerName: string; discord: PlayerDiscordInfo; canManage: boolean }) => {
    const queryClient = useQueryClient();
    const refresh = () => void queryClient.invalidateQueries({ queryKey: [ 'player', playerId ] });
    const signOut = useMutation({ mutationFn: () => endSiteSessions(playerId), onSettled: refresh });
    const unlink = useMutation({ mutationFn: () => unlinkDiscord(playerId), onSettled: refresh });

    return (
        <Panel title="Discord">
            <dl>
                <Kv label="Username">{discord.username ? `@${discord.username}` : 'known once they sign in with it'}</Kv>
                <Kv label="Discord id"><span className="font-mono text-xs">{discord.id}</span></Kv>
                <Kv label="Linked">{formatDateTime(discord.linkedAtUtc)}</Kv>
                <Kv label="Signed in on the site">{discord.activeSignIns === 0 ? 'nowhere' : plural(discord.activeSignIns, 'browser')}</Kv>
            </dl>
            {canManage && (
                <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
                    <Button
                        variant="secondary"
                        icon={<LogOut />}
                        disabled={signOut.isPending || discord.activeSignIns === 0}
                        onClick={() => ask({ title: `Sign ${playerName} out of the site everywhere?`, confirm: 'Sign out' }, () => signOut.mutate())}
                    >
                        Sign out of the site
                    </Button>
                    <Button
                        variant="danger"
                        icon={<Unlink />}
                        disabled={unlink.isPending}
                        onClick={() => ask({
                            title: `Unlink ${discord.username ? `@${discord.username}` : 'their Discord account'} from ${playerName}?`,
                            body: 'They can\'t sign in to the site with it any more, and it could sign up as a new player.',
                            confirm: 'Unlink',
                            danger: true,
                        }, () => unlink.mutate())}
                    >
                        Unlink Discord
                    </Button>
                </div>
            )}
            {(signOut.error ?? unlink.error) && <div className="px-4 pb-3"><ErrorNotice error={signOut.error ?? unlink.error} /></div>}
        </Panel>
    );
};
