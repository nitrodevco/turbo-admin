import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { saveFile } from '#/lib/download';

import { api, apiBlob, post, put, remove } from './client';
import type { RoomVisitItem } from './players';
import type { RoomCategoryGroup, RoomSettingsRequest } from './types';

export interface RoomActionResponse {
    message: string;
}

export const useRoomCategories = () => useQuery({
    queryKey: [ 'room-categories' ],
    queryFn: () => api<RoomCategoryGroup[]>('/rooms/categories'),
    staleTime: 5 * 60_000,
});

/** AvatarDanceType. */
export const DANCES: Record<number, string> = { 0: 'Not dancing', 1: 'Dance', 2: 'Pogo mogo', 3: 'Duck funk', 4: 'The Rollie' };

/** A bot standing in a room: whose it is and how it is set. */
export interface RoomBotItem {
    id: number;
    name: string;
    motto: string;
    figure: string;
    gender: number;
    ownerId: number;
    ownerName: string;
    chatText: string;
    autoChat: boolean;
    chatDelaySeconds: number;
    mixSentences: boolean;
    freeRoam: boolean;
    dance: number;
}

/** What staff set on a bot. */
export type RoomBotRequest = Omit<RoomBotItem, 'id' | 'ownerId' | 'ownerName'>;

/** The bots standing in a room, by name. */
export const useRoomBots = (id: number) => useQuery({
    queryKey: [ 'room', id, 'bots' ],
    queryFn: () => api<RoomBotItem[]>(`/rooms/${id}/bots`),
});

/** A furniture item in a room: what it is, the logic the server runs for it, whose it is, where it stands and its data. */
export interface RoomFurnitureItem {
    id: number;
    definitionId: number;
    className: string;
    name: string | null;
    spriteId: number;
    wall: boolean;
    logic: string;
    ownerId: number;
    ownerName: string;
    x: number;
    y: number;
    z: number;
    rotation: number;
    extraData: string | null;
}

/** The furniture in a room, by classname. */
export const useRoomFurniture = (id: number) => useQuery({
    queryKey: [ 'room', id, 'furniture' ],
    queryFn: () => api<RoomFurnitureItem[]>(`/rooms/${id}/furniture`),
});

/** A pet standing in a room: what it is, whose it is and how it is doing, as last written. */
export interface RoomPetItem {
    id: number;
    name: string;
    typeId: number;
    paletteId: number;
    color: string;
    /** Grows with time: its level is not set by hand. */
    isMonsterplant: boolean;
    ownerId: number;
    ownerName: string;
    level: number;
    energy: number;
    nutrition: number;
    anyoneCanRide: boolean;
    hasBreedingPermission: boolean;
}

/** What staff set on a pet; each value left out stays as the pet has it. */
export type RoomPetRequest = Partial<Pick<RoomPetItem, 'name' | 'level' | 'energy' | 'nutrition' | 'anyoneCanRide' | 'hasBreedingPermission'>>;

/** The pets standing in a room, by name. */
export const useRoomPets = (id: number) => useQuery({
    queryKey: [ 'room', id, 'pets' ],
    queryFn: () => api<RoomPetItem[]>(`/rooms/${id}/pets`),
});

/** The players who went into a room, newest first. */
export const useRoomVisitors = (id: number) => useQuery({
    queryKey: [ 'room', id, 'visitors' ],
    queryFn: () => api<RoomVisitItem[]>(`/rooms/${id}/visitors`),
});

const room = (id: number) => `/rooms/${id}`;

/** Everything the panel can do to one room. Each answers with a sentence to show. */
export const roomCalls = (id: number) => ({
    saveSettings: (settings: RoomSettingsRequest) => put<RoomActionResponse>(`${room(id)}/settings`, settings),
    kick: (playerId: number) => post<RoomActionResponse>(`${room(id)}/kick`, { playerId }),
    mute: (playerId: number, minutes: number) => post<RoomActionResponse>(`${room(id)}/mute`, { playerId, minutes }),
    ban: (target: { playerId?: number; name?: string }, duration: string) =>
        post<RoomActionResponse>(`${room(id)}/ban`, { ...target, duration }),
    unban: (playerId: number) => remove<RoomActionResponse>(`${room(id)}/bans/${playerId}`),
    removeRights: (playerId: number) => remove<RoomActionResponse>(`${room(id)}/rights/${playerId}`),
    removeAllRights: () => remove<RoomActionResponse>(`${room(id)}/rights`),
    kickAll: () => post<RoomActionResponse>(`${room(id)}/kick-all`),
    setMuted: (muted: boolean) => put<RoomActionResponse>(`${room(id)}/muted`, { muted }),
    unload: () => post<RoomActionResponse>(`${room(id)}/unload`),
    giveTo: (name: string) => put<RoomActionResponse>(`${room(id)}/owner`, { name }),
    alert: (message: string) => post<RoomActionResponse>(`${room(id)}/alert`, { message }),
    saveBot: (botId: number, bot: RoomBotRequest) => put<RoomActionResponse>(`${room(id)}/bots/${botId}`, bot),
    pickupBot: (botId: number) => post<RoomActionResponse>(`${room(id)}/bots/${botId}/pickup`),
    savePet: (petId: number, pet: RoomPetRequest) => put<RoomActionResponse>(`${room(id)}/pets/${petId}`, pet),
    pickupPet: (petId: number) => post<RoomActionResponse>(`${room(id)}/pets/${petId}/pickup`),
    pickupFurniture: (itemId: number) => post<RoomActionResponse>(`${room(id)}/furniture/${itemId}/pickup`),
});

/**
 * Runs a room action and refreshes the room after it, keeping the last answer to show: the
 * server's sentence, or why it refused.
 */
export const useRoomAction = (id: number) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (action: () => Promise<RoomActionResponse>) => action(),
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: [ 'room', id ] });
            void queryClient.invalidateQueries({ queryKey: [ 'rooms' ] });
        },
    });
};

/** A line about a room file, and how many times it applies. */
export interface RoomCopyNote {
    text: string;
    count: number;
}

/** A furni of a room file this hotel does not have, and how many of it there are. */
export interface RoomCopyMissingFurni {
    name: string;
    count: number;
}

/** What building a room from its file would make, and what it would leave out or change. */
export interface RoomCopyPlan {
    name: string;
    description: string;
    copiedFrom: string;
    /** The hotel's model it is built on; null when it gets a floor plan of its own. */
    model: string | null;
    width: number;
    length: number;
    floorItems: number;
    wallItems: number;
    wiredBoxes: number;
    bots: number;
    pets: number;
    missing: RoomCopyMissingFurni[];
    notes: RoomCopyNote[];
}

export interface RoomCopyBuilt {
    roomId: number;
    name: string;
    plan: RoomCopyPlan;
}

/** A room file, as `downloadRoom` or the QX script "Room Copy" saves one, and what to make of it here. */
export interface RoomCopyRequest {
    copy: unknown;
    ownerName: string;
    name: string;
    /** 0 for none, when the room goes in a Public tab category instead. */
    categoryId: number;
    publicCategoryId: number;
}

/** Building a room from its file: what it would come to, which makes nothing, and the room itself. */
export const roomCopyCalls = {
    preview: (copy: unknown) => post<RoomCopyPlan>('/rooms/copies/preview', { copy }),
    build: (request: RoomCopyRequest) => post<RoomCopyBuilt>('/rooms/copies', request),
};

/** Saves a room as the JSON file the Import page builds one from, on this hotel or another. */
export const downloadRoom = async (room: { id: number; name: string }) => {
    // What a file name can't hold goes, and so do the dots and spaces it may not end with.
    const name = room.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase();

    saveFile(await apiBlob(`/rooms/${room.id}/copy`), `${[ 'turbo-room', room.id, name ].filter(Boolean).join('-')}.json`);
};
