import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, post, remove } from './client';

/** Where the hotel's packet ids stand. */
export interface ClientUpdate {
    /** The revision the server speaks, and a client must say in its hello. */
    revision: string;
    /** The revision of rotated ids waiting for a client built with them, if any. */
    pendingRevision: string | null;
    /** When the waiting ids are spoken, while players are being warned. */
    activatesAtUtc: string | null;
    /** Whether the hotel has an address to call for a client rebuild. */
    deployConfigured: boolean;
    /** Whether the hotel has a token a client build may fetch the ids with. */
    buildTokenConfigured: boolean;
    /** Whether you may rotate, deploy, activate and discard. */
    canManage: boolean;
}

/** The settings behind this page, saved through the settings API. */
export const CLIENT_UPDATE_SETTINGS = {
    deployUrl: 'Turbo:ClientUpdate:DeployUrl',
} as const;

const KEY = [ 'client-update' ];

/** How often the page asks again while ids wait or a warning counts down: a build reports in on its own. */
const WAITING_REFETCH_MS = 3000;

export const useClientUpdate = () => useQuery({
    queryKey: KEY,
    queryFn: () => api<ClientUpdate>('/client-update'),
    refetchInterval: query => (query.state.data?.pendingRevision ? WAITING_REFETCH_MS : false),
});

const useAct = <T>(act: () => Promise<T>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: act,
        onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
    });
};

/** Gives every packet a new id, kept waiting until a client built with them is in place. */
export const useRotatePacketIds = () => useAct(() => post<ClientUpdate>('/client-update/rotate'));

/** Has the server call the deploy address, which starts a client build. */
export const useDeployClient = () => useAct(() => post<ClientUpdate>('/client-update/deploy'));

/** Warns the players online, then speaks the waiting ids and closes every connection. */
export const useActivatePacketIds = () => useAct(() => post<ClientUpdate>('/client-update/activate'));

/** Throws the waiting ids away. */
export const useDiscardPacketIds = () => useAct(() => remove<ClientUpdate>('/client-update/pending'));

/**
 * Has the hotel make a new build token and save it. The answer is the only time the token is
 * shown; the one before it stops working at once.
 */
export const useMakeBuildToken = () => useAct(() => post<{ token: string }>('/client-update/build-token'));
