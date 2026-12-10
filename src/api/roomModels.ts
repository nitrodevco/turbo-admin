import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type ListOrder, orderParams } from '#/lib/sort';

import { api, post, put, remove } from './client';

/** Which models a list shows: the hotel's, the floor plans rooms drew themselves, or both. */
export type RoomModelKind = 'stock' | 'own' | 'all';

export interface RoomModelItem {
    id: number;
    name: string;
    /** Its size as a room reads it; 0 for a model that does not read. */
    width: number;
    height: number;
    /** How many of its tiles can be stood on. */
    tiles: number;
    doorX: number;
    doorY: number;
    /** 0 north, clockwise to 7 north-west. */
    doorRotation: number;
    /** Whether players may create a room on it. */
    enabled: boolean;
    /** A floor plan a room drew itself, changed only in that room. */
    custom: boolean;
    /** How many rooms are built on it. */
    rooms: number;
    /** Why the hotel leaves it out, for a model that does not read. */
    error: string | null;
}

export interface RoomModelList {
    total: number;
    page: number;
    pageSize: number;
    order: ListOrder;
    models: RoomModelItem[];
    canManage: boolean;
}

export interface RoomModelDetail {
    item: RoomModelItem;
    /** The heightmap, one row a line: x for no tile, 0-9 then a-z for a tile's height. */
    model: string;
}

export interface RoomModelInput {
    name: string;
    model: string;
    doorX: number;
    doorY: number;
    doorRotation: number;
    enabled: boolean;
}

export const useRoomModels = (text: string, kind: RoomModelKind, page: number, order: ListOrder | null) => useQuery({
    queryKey: [ 'content', 'room-models', kind, text, page, order ],
    queryFn: () => api<RoomModelList>(`/content/room-models?${new URLSearchParams({ q: text, kind, page: String(page), ...orderParams(order) })}`),
    // The list keeps showing the last page while the next one loads.
    placeholderData: keepPreviousData,
});

export const useRoomModel = (id: number | null) => useQuery({
    queryKey: [ 'content', 'room-models', 'one', id ],
    queryFn: () => api<RoomModelDetail>(`/content/room-models/${id}`),
    enabled: id !== null,
});

/** A change to the room models; the list and the open model are read again. */
export const useRoomModelEdit = <A extends unknown[], R>(call: (...args: A) => Promise<R>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (args: A) => call(...args),
        onSettled: () => void queryClient.invalidateQueries({ queryKey: [ 'content', 'room-models' ] }),
    });
};

export const roomModelCalls = {
    create: (input: RoomModelInput) => post<RoomModelDetail>('/content/room-models', input),
    update: (id: number, input: RoomModelInput) => put<RoomModelDetail>(`/content/room-models/${id}`, input),
    delete: (id: number) => remove<void>(`/content/room-models/${id}`),
};

/** A model of an imported file that was left out, and why. */
export interface RoomModelImportRefusal {
    name: string;
    reason: string;
}

/** What an import did: how many models it added, changed and left as they were, and which it refused. */
export interface RoomModelImportResult {
    added: number;
    updated: number;
    skipped: number;
    refused: RoomModelImportRefusal[];
}

/** The hotel's models as one file: what Export saves and Import takes in. */
export interface RoomModelFile {
    models: RoomModelInput[];
}

/** Takes an exported file's models in, by name; `overwrite` changes the ones the hotel has already. */
export const importRoomModels = (models: RoomModelInput[], overwrite: boolean) =>
    post<RoomModelImportResult>('/content/room-models/import', { models, overwrite });

/** Saves the hotel's models as a JSON file, handed to the browser as a download. */
export const downloadRoomModels = async () => {
    const file = await api<RoomModelFile>('/content/room-models/export');
    const url = URL.createObjectURL(new Blob([ JSON.stringify(file, null, 2) ], { type: 'application/json' }));
    const link = document.createElement('a');

    link.href = url;
    link.download = 'room-models.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return file.models.length;
};

/** The models a chosen file holds: an exported file, or a bare list of models. Throws when it is neither. */
export const readRoomModelFile = (text: string): RoomModelInput[] => {
    let parsed: unknown;

    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error('The file is not JSON. Import takes a file this page exported.');
    }

    const models = Array.isArray(parsed) ? parsed : (parsed as Partial<RoomModelFile> | null)?.models;

    if (!Array.isArray(models) || models.some(x => typeof x !== 'object' || x === null))
        throw new Error('The file holds no list of room models. Import takes a file this page exported.');

    return models as RoomModelInput[];
};
