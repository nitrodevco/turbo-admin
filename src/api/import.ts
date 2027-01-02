import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type BundleKind, type GamedataFileKind, postForm } from './bundles';
import { api, post } from './client';
import type { ChatStyleClientChange } from './content';
import type { FurnitureDraft } from './gamedata';

/** A part a clothing bundle draws, by the type and number its file names it by. */
export interface ClothingBundlePart {
    type: string;
    /** The parts of one number are one layer. */
    number: number;
    /** Which of the piece's colours its layer is guessed to take; 0 for none. */
    color: number;
    /** The hotel has the bundle, without this part. */
    isNew: boolean;
}

/** A clothing bundle as a piece would be made of it, guessed from its name and its pictures' names. */
export interface ClothingBundle {
    name: string;
    /** The kind of clothing (`ch`); null when nothing says. */
    kind: string | null;
    gender: 'M' | 'F' | 'U';
    /** What it draws, a layer after the other; none when it can't be worn. */
    parts: ClothingBundlePart[];
    /** What the hotel's own file of the name draws for a piece and this one does not. */
    lost: ClothingBundlePart[];
    /** The pieces drawn from it already, by id. */
    pieces: number[];
    /** All of it, and each layer, as its own pictures draw it: PNGs in base64. */
    picture: string | null;
    layers: { number: number; image: string }[];
}

/** A library as the bundle it would be kept as. */
export interface ImportBundle {
    kind: BundleKind;
    name: string;
    inHotel: boolean;
    /** The hotel's bundle of the name is this very file. */
    isUnchanged: boolean;
    /** The name is Habbo's: keeping it would replace Habbo's own. */
    isHabbo: boolean;
    furniture: FurnitureDraft | null;
    clothing: ClothingBundle | null;
    /** Why nothing can be made of it, though it can be kept. */
    problem: string | null;
}

/** Where a picture or a sound would be kept, and what is there. */
export interface ImportFile {
    /** Its path in the asset folder (`c_images/album1584/ABC.gif`); null when staff have to say. */
    path: string | null;
    isPicture: boolean;
    width: number | null;
    height: number | null;
    inHotel: boolean;
    isUnchanged: boolean;
    isHabbo: boolean;
    /** Why it can't be kept there. */
    problem: string | null;
}

/** The chat bubbles' library as a file, and what taking it in would do. */
export interface ImportChatStyles {
    styles: number;
    added: number;
    updated: number;
    /** The hotel's bubbles look as the file has them. */
    isUnchanged: boolean;
    /** The styles added and updated. */
    items: ChatStyleClientChange[];
}

/** What the server found a file to be, with nothing kept. Exactly one is set. */
export interface ImportReading {
    bundle: ImportBundle | null;
    file: ImportFile | null;
    chatStyles: ImportChatStyles | null;
    gamedata: GamedataFileKind | null;
}

/** A piece of clothing to make of a bundle, or the parts to add to the piece `pieceId`. */
export interface ClothingPieceRequest {
    bundle: string;
    /** In the order they are drawn. */
    parts: { type: string; number: number; color: number }[];
    pieceId: number | null;
    kind: string;
    gender: string;
    club: number;
    /** Only a player who owns it may wear it. */
    owned: boolean;
    hides: string[];
}

/** What a file is, with nothing kept; `name` is the bundle's name or the file's path to read it as, instead of its own. */
export const readImport = (file: File, name: string | null) => {
    const form = new FormData();

    form.append('file', file);

    if (name)
        form.append('name', name);

    return postForm<ImportReading>('/import/read', form);
};

/** Keeps a picture or a sound at its path in the asset folder; over one of Habbo's only with `replaceHabbo`. */
export const keepFile = (file: File, path: string, replaceHabbo: boolean) => {
    const form = new FormData();

    form.append('file', file);
    form.append('path', path);
    form.append('replaceHabbo', String(replaceHabbo));

    return postForm<void>('/import/files', form);
};

/** Makes pieces of bundles the hotel has; `furnitureId` is the floor furni that gives those only an owner may wear. */
export const makeClothing = async (pieces: ClothingPieceRequest[], furnitureId: number | null) =>
    (await post<{ ids: number[] }>('/gamedata/clothing', { pieces, furnitureId })).ids;

const CLOTHING_KEY = [ 'gamedata', 'clothing' ];

/** The uploaded clothing bundles no piece is made of, by name: nobody can wear them yet. */
export const useUnwornClothing = () => useQuery({
    queryKey: [ ...CLOTHING_KEY, 'unworn' ],
    queryFn: () => api<string[]>('/gamedata/clothing/unworn'),
});

/** What pieces these bundles of the hotel's would make. */
export const useClothingBundles = (names: string[]) => useQuery({
    queryKey: [ ...CLOTHING_KEY, 'bundles', names ],
    queryFn: () => Promise.all(names.map(name => api<ClothingBundle>(`/gamedata/clothing/bundles/${encodeURIComponent(name)}`))),
    enabled: names.length > 0,
});

export const useMakeClothing = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ pieces, furnitureId }: { pieces: ClothingPieceRequest[]; furnitureId: number | null }) => makeClothing(pieces, furnitureId),
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: [ 'gamedata' ] }),
    });
};
