import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, post, put, remove } from './client';
import type { PublishTarget, PublishTargetInput } from './targets';

/** A build of the client that was published. Only the live one has its files here. */
export interface ClientRelease {
    id: number;
    /** The build's own name: its commit, or when it was built. */
    build: string;
    /** The server builds them from the repository; the other two are only on releases from before it did. */
    source: 'upload' | 'build' | 'repository';
    size: number;
    playerId: number;
    playerName: string | null;
    /** What the server built it from; null for one built elsewhere. */
    branch: string | null;
    commitTitle: string | null;
    createdAt: string;
    /** What the targets have now. */
    live: boolean;
    /** When it last went live, with which packet ids, and whether with the encryption key. */
    publishedAt: string;
    revision: string | null;
    encrypted: boolean;
    /** Why this server can't publish it; null when it can. */
    problem: string | null;
}

export interface ClientTarget extends PublishTarget {
    publishedAt: string | null;
    /** The packet ids of the client it has; null when none was published, or a switch was cut short. */
    revision: string | null;
}

/** The git repository the server builds the client from. Its access token is never sent. */
export interface ClientRepository {
    url: string;
    branch: string;
    /** The user name sent with the token; empty for the one most hosts take. */
    user: string;
    hasToken: boolean;
    /** Where the branch was at `checkedAt`; null while it has not been read. */
    headCommit: string | null;
    checkedAt: string | null;
    /** Why it could not be read then. */
    error: string | null;
}

/** A repository as staff enter it: no `token` keeps the saved one while the host stays, an empty one clears it. */
export interface ClientRepositoryInput {
    url: string;
    branch: string;
    user: string;
    token?: string;
}

/** A deploy: one runs at a time, and the last one is kept until the next. */
export interface ClientJob {
    kind: 'client-deploy';
    id: string;
    title: string;
    status: 'running' | 'done' | 'failed' | 'canceled';
    phase: string;
    total: number;
    done: number;
    failed: number;
    log: string[];
    result: string | null;
    error: string | null;
    startedAt: string;
    finishedAt: string | null;
}

export interface ClientOverview {
    /** The packet ids the server speaks, and a client must say in its hello. */
    revision: string;
    /** Whether clients are given a key to encrypt their connection with, so a shuffle makes a new one too. */
    encrypts: boolean;
    /** Whether a deploy gives the hotel and its client new packet ids, which disconnects everyone. */
    shuffleOnRelease: boolean;
    /** Whether a push to the repository's branch is built and deployed by itself. */
    deployOnPush: boolean;
    job: ClientJob | null;
    /** The last that went live, newest first. */
    releases: ClientRelease[];
    targets: ClientTarget[];
    repository: ClientRepository | null;
    /** What the server lacks to build a client; null when it can. */
    buildProblem: string | null;
    canManage: boolean;
    /** Whether the viewer may choose what the server builds (`admin.client.repository`). */
    canChangeRepository: boolean;
}

/** A commit of the repository's branch. */
export interface ClientCommit {
    hash: string;
    title: string;
    committedAt: string;
}

/** The setting this page changes, saved through the settings API. */
export const CLIENT_SETTINGS = {
    deployOnPush: 'Turbo:ClientUpdate:DeployOnPush',
} as const;

const KEY = [ 'client' ];

const RUNNING_REFETCH_MS = 1000;
/** A push may start a deploy, which the page is not told of. */
const IDLE_REFETCH_MS = 10_000;

/** The job as `JobPanel` shows any: named by its kind, and with nothing that fails by itself. */
const read = (client: Omit<ClientOverview, 'job'> & { job: Omit<ClientJob, 'kind' | 'failed'> | null }): ClientOverview =>
    ({ ...client, job: client.job && { ...client.job, kind: 'client-deploy', failed: 0 } });

type Answer = Parameters<typeof read>[0];

export const useClient = () => useQuery({
    queryKey: KEY,
    queryFn: async () => read(await api<Answer>('/client')),
    refetchInterval: query => (query.state.data?.job?.status === 'running' ? RUNNING_REFETCH_MS : IDLE_REFETCH_MS),
});

/** A change: the server answers with the whole page as it is afterwards. */
const useChange = <T = void>(change: (input: T) => Promise<Answer>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (input: T) => read(await change(input)),
        onSuccess: client => queryClient.setQueryData(KEY, client),
        // Refused because something changed meanwhile: the page shows what.
        onError: () => queryClient.invalidateQueries({ queryKey: KEY }),
    });
};

/** Publishes the live release again. */
export const usePublishAgain = () => useChange(() => post<Answer>('/client/deploy'));

/** Builds a commit of the repository's branch and deploys it: the newest, or the one named, which turns auto deploy off. */
export const useBuildClient = () => useChange((build: { commit: string | null }) => post<Answer>('/client/build', build));

/** The newest commits of the repository's branch, which the server asks its host for each time. */
export const useCommits = () => useQuery({
    queryKey: [ 'client-commits' ],
    queryFn: () => api<ClientCommit[]>('/client/repository/commits'),
    gcTime: 0,
    retry: false,
});

export const useSaveRepository = () => useChange((input: ClientRepositoryInput) => put<Answer>('/client/repository', input));

export const useForgetRepository = () => useChange(() => remove<Answer>('/client/repository'));

/** The branches of the repository being entered, which the server reads with the token given or saved. */
export const useFindBranches = () => useMutation({
    mutationFn: (input: ClientRepositoryInput) => post<{ branches: string[]; default: string | null }>('/client/repository/branches', input),
});

export const useCancelClientJob = () => useChange(() => post<Answer>('/client/job/cancel'));

export const useSaveClientTarget = () => useChange(({ id, input }: { id: number | null; input: PublishTargetInput }) =>
    id === null ? post<Answer>('/client/targets', input) : put<Answer>(`/client/targets/${id}`, input));

export const useDeleteClientTarget = () => useChange((id: number) => remove<Answer>(`/client/targets/${id}`));

export const useForgetClientHostKey = () => useChange((id: number) => post<Answer>(`/client/targets/${id}/forget-host-key`));

export const useTestClientTarget = () => useMutation({
    mutationFn: (id: number) => post<{ ok: boolean; message: string }>(`/client/targets/${id}/test`),
});
