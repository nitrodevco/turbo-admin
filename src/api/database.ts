import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { saveFile } from '#/lib/download';

import { api, apiBlob, post, remove } from './client';

/** A table of the database: to back up, or to free up the space of. */
export interface DatabaseTable {
    name: string;
    rows: number;
    /** MySQL's own count, which it keeps as it goes: near, not exact. */
    rowsEstimated: boolean;
    /** Its data and indexes, when the database says. */
    bytes: number | null;
    /** What freeing up its space could give back at most, when the database says. */
    freeBytes: number | null;
}

/** What freeing up a table's space gave back, or why it could not be done. */
export interface OptimizedTable {
    name: string;
    freedBytes: number;
    error: string | null;
}

/** A backup built on the server, kept to download until `keptUntilUtc`. */
export interface DatabaseBackup {
    id: string;
    fileName: string;
    tables: string[];
    rows: number;
    bytes: number;
    builtById: number;
    builtByName: string;
    builtAtUtc: string;
    keptUntilUtc: string;
}

const DATABASE_KEY = [ 'database' ] as const;
const BACKUPS_KEY = [ ...DATABASE_KEY, 'backups' ] as const;
const TABLES_KEY = [ ...DATABASE_KEY, 'tables' ] as const;

export const useDatabaseTables = () => useQuery({
    queryKey: TABLES_KEY,
    queryFn: () => api<{ tables: DatabaseTable[] }>('/database/tables'),
});

export const useDatabaseBackups = () => useQuery({
    queryKey: BACKUPS_KEY,
    queryFn: () => api<{ items: DatabaseBackup[]; keepMinutes: number }>('/database/backups'),
    // A backup goes when its time is up: the list follows without a reload.
    refetchInterval: 60_000,
});

/** Builds a backup of the tables named; a large one runs as a job, which `api` waits out. */
export const useBuildDatabaseBackup = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (tables: string[]) => post<DatabaseBackup>('/database/backups', { tables }),
        onSettled: () => queryClient.invalidateQueries({ queryKey: BACKUPS_KEY }),
    });
};

/** Frees up the space of the tables named, one after another; large ones run as a job too. */
export const useFreeUpSpace = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (tables: string[]) => post<{ tables: OptimizedTable[] }>('/database/optimize', { tables }),
        onSettled: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
    });
};

export const useDeleteDatabaseBackup = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => remove<void>(`/database/backups/${encodeURIComponent(id)}`),
        onSettled: () => queryClient.invalidateQueries({ queryKey: BACKUPS_KEY }),
    });
};

/** Saves a backup's SQL file. */
export const downloadDatabaseBackup = async (backup: DatabaseBackup) =>
    saveFile(await apiBlob(`/database/backups/${encodeURIComponent(backup.id)}/file`), backup.fileName);
