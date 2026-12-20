import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, post, put, remove } from './client';

/** A furni the recycler can give, by its class name. */
export interface RecyclerPrize {
    id: number;
    level: number;
    furni: string;
    /** Whether the hotel has a furni called that; one it lacks is given by no recycle. */
    known: boolean;
    name: string | null;
}

/** A level of the prize table: one recycle in `odds` gives one of its prizes. */
export interface RecyclerLevel {
    id: number;
    level: number;
    odds: number;
    prizes: RecyclerPrize[];
}

export interface RecyclerTable {
    /** Lowest level first. */
    levels: RecyclerLevel[];
    /** Prizes of a level the table has no odds for: given once the level is added. */
    unlevelled: RecyclerPrize[];
    canManage: boolean;
}

/** The levels the client has a star for. */
export const RECYCLER_LEVELS = [ 1, 2, 3, 4, 5, 6, 7, 8 ];

export const useRecyclerTable = () => useQuery({
    queryKey: [ 'recycler' ],
    queryFn: () => api<RecyclerTable>('/recycler'),
});

/** A change to the prize table; the table is read again. */
export const useRecyclerEdit = <A extends unknown[], R>(call: (...args: A) => Promise<R>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (args: A) => call(...args),
        onSettled: () => void queryClient.invalidateQueries({ queryKey: [ 'recycler' ] }),
    });
};

export const recyclerCalls = {
    addLevel: (level: number, odds: number) => post<{ id: number }>('/recycler/levels', { level, odds }),
    saveLevel: (id: number, level: number, odds: number) => put<{ id: number }>(`/recycler/levels/${id}`, { level, odds }),
    deleteLevel: (id: number) => remove<void>(`/recycler/levels/${id}`),
    addPrize: (level: number, furni: string) => post<{ id: number }>('/recycler/prizes', { level, furni }),
    deletePrize: (id: number) => remove<void>(`/recycler/prizes/${id}`),
};
