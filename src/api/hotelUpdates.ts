import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, post, put } from './client';

/** What updates on its own: the server, this panel and the website as one, the game client, and its imager. */
export type HotelPart = 'hotel' | 'client' | 'imager';

/** A change a newer version brings. */
export interface UpdateCommit {
    repository: string;
    commit: string;
    title: string;
    at: string;
}

/** A part as the updater last saw it (the server's `UpdatePartResponse`). */
export interface UpdatePart {
    part: HotelPart;
    /** `waiting` for a yes, as the newer version would not load a plugin or deletes data; `postponed` by staff, or because the hotel was closed. */
    state: 'current' | 'available' | 'waiting' | 'postponed' | 'failed';
    branch: string;
    /** The commits that are live and newest; empty for a part that isn't live yet. */
    live: string;
    liveAt: string | null;
    newest: string;
    newestAt: string | null;
    /** The newest of what it brings; `commitCount` says how many there are. */
    commits: UpdateCommit[];
    commitCount: number;
    /** Whether the hotel restarts for it. */
    restarts: boolean;
    /** Why it waits, was postponed or failed. */
    message: string;
}

export type UpdateStep = 'building' | 'checking' | 'counting' | 'backingUp' | 'migrating' | 'starting' | 'restoring';

/** The update under way. */
export interface UpdateRun {
    part: HotelPart;
    step: UpdateStep;
    since: string;
    /** Who asked for it; empty when it started by itself, or on the server. */
    by: string;
    log: string;
}

/** How the last update ended. */
export interface UpdateResult {
    part: HotelPart;
    outcome: 'updated' | 'nothing' | 'waiting' | 'postponed' | 'failed';
    at: string;
    by: string;
    message: string;
    log: string;
}

export interface HotelUpdates {
    /** Whether an updater on the server does what the panel asks. */
    listens: boolean;
    /** Something was asked that it hasn't begun yet. */
    asked: boolean;
    checkedAt: string | null;
    parts: UpdatePart[];
    running: UpdateRun | null;
    last: UpdateResult | null;
    automatic: HotelPart[];
    /** The time of day automatic updates wait for (`HH:mm`, by the server's clock); null for none. */
    at: string | null;
}

const UPDATES_KEY = [ 'hotel-updates' ] as const;

/** Asked again every few seconds while an update is under way, so the page also goes on once a restarted server answers. */
export const useHotelUpdates = () => useQuery({
    queryKey: UPDATES_KEY,
    queryFn: () => api<HotelUpdates>('/updates'),
    refetchInterval: query => (query.state.data?.running || query.state.data?.asked ? 3_000 : 60_000),
});

const useChange = <T>(change: (value: T) => Promise<HotelUpdates>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: change,
        onSuccess: data => queryClient.setQueryData(UPDATES_KEY, data),
    });
};

/** Puts a part's newest version live; `anyway` also when it would not load a plugin that is installed, or deletes data. */
export const useUpdateHotel = () => useChange((asked: { part: HotelPart; anyway: boolean }) => post<HotelUpdates>('/updates', asked));

/** Looks for newer versions now, which the updater does by itself every few minutes. */
export const useCheckForUpdates = () => useChange(() => post<HotelUpdates>('/updates/check'));

export const useSetAutomaticUpdates = () => useChange((automatic: { parts: HotelPart[]; at: string | null }) => put<HotelUpdates>('/updates/automatic', automatic));

/** What an update wrote: the end of it, when it is long. */
export const useUpdateLog = (name: string, running: boolean) => useQuery({
    queryKey: [ ...UPDATES_KEY, 'log', name ],
    queryFn: () => api<{ text: string }>(`/updates/logs/${encodeURIComponent(name)}`),
    refetchInterval: running ? 3_000 : false,
});
