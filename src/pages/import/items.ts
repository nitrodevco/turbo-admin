import type { GamedataFileKind } from '#/api/bundles';
import type { FurnitureCreated } from '#/api/gamedata';
import type { ClothingBundle, ImportBundle, ImportChatStyles, ImportFile } from '#/api/import';
import type { PackReport } from '#/api/packs';
import type { RoomCopyBuilt } from '#/api/rooms';
import { plural } from '#/lib/plural';
import type { CaptureOptions } from '#/pages/catalog/capture';
import { definitionsOf, type FurnitureForm } from '#/pages/gamedata/furnitureDraft';
import { optionsOf, type PackDraft } from '#/pages/packs/packDraft';
import { placementOf } from '#/pages/rooms/categoryValues';

import { addedTo, type ClothingForm, clothingFormOf, clothingProblem, pairUp, piecesOf } from './clothing';
import type { Job } from './install';
import type { Recognised } from './recognise';

/** What a dropped file is. */
export type Found
    = | Recognised
        | { type: 'bundle'; bundle: ImportBundle }
        | { type: 'file'; file: ImportFile }
        | { type: 'bubbles'; bubbles: ImportChatStyles }
        | { type: 'gamedata'; gamedata: GamedataFileKind };

/** What a preview that plans on the server says of itself: whether it can be installed as shown, and what an install of it deletes. */
export interface PlanStatus {
    ready: boolean;
    /** It can be, and would change nothing. */
    idle?: boolean;
    deletes?: string;
}

/** Whose a room is built for, named what and where; null is for the page to fill in, and the category for staff to pick. */
export interface RoomDraft {
    owner: string | null;
    name: string | null;
    category: string;
}

export const NEW_ROOM: RoomDraft = { owner: null, name: null, category: '' };

/** A dropped file: what it is, what staff chose about it, and what became of it. */
export interface ImportItem {
    id: number;
    file: File;
    /** What to keep it as instead of its own name; null for that. */
    name: string | null;
    reading: boolean;
    found: Found | null;
    /** Why it can't be taken, or what went wrong installing it. */
    error: unknown;
    replaceHabbo: boolean;
    furniture: { make: boolean; form: FurnitureForm } | null;
    /** The piece a newer clothing file's new parts go to; null for none. */
    addTo: number | null;
    pack: PackDraft;
    capture: CaptureOptions;
    /** The reward tracks of a capture that are not taken in. */
    skipped: ReadonlySet<string>;
    room: RoomDraft;
    plan: PlanStatus;
    kept: boolean;
    made: FurnitureCreated | null;
    /** The room built of it. */
    built: RoomCopyBuilt | null;
    /** What installing a pack did, item by item. */
    report: PackReport | null;
    /** What installing it did; null until it is done. */
    done: string | null;
}

/** Clothing bundles a piece is made of, one or the men's and women's of a pair, and the form they share. */
export interface ClothingGroup {
    key: string;
    items: ImportItem[];
    bundles: ClothingBundle[];
}

/** The clothing an item makes a piece of: one the hotel has pieces of keeps them, and one without parts can't be worn. */
const newClothingOf = (item: ImportItem) =>
    (item.found?.type === 'bundle' && item.found.bundle.clothing && item.found.bundle.clothing.parts.length > 0 && item.found.bundle.clothing.pieces.length === 0
        ? item.found.bundle.clothing
        : null);

/** The items as the page shows them: each by itself, but for clothing that shares a form. */
export const groupsOf = (items: ImportItem[]): (ImportItem | ClothingGroup)[] => {
    const clothing = pairUp(items.filter(x => newClothingOf(x)), x => newClothingOf(x)!.name);

    return items.flatMap((item): (ImportItem | ClothingGroup)[] => {
        const group = clothing.find(x => x.includes(item));

        if (!group)
            return [ item ];

        // Where the first of them was dropped.
        if (group.some(x => x.id < item.id))
            return [];

        const bundles = group.map(x => newClothingOf(x)!);

        return [ { key: group.map(x => x.id).join('+'), items: group, bundles } ];
    });
};

export const isGroup = (shown: ImportItem | ClothingGroup): shown is ClothingGroup => 'bundles' in shown;

/** The form of a group, as staff left it or as its bundles fill it in. */
export const formOf = (forms: Record<string, ClothingForm>, group: ClothingGroup) => forms[group.key] ?? clothingFormOf(group.bundles);

const HABBOS = 'It has the name of one of Habbo\'s: give it another, or tick to replace Habbo\'s.';

const roomNeeds = ({ owner, name, category }: RoomDraft) =>
    (!owner?.trim() ? 'Say who gets the room.' : !name?.trim() ? 'The room needs a name.' : !category ? 'Pick the room\'s category.' : null);

/** What staff still have to do before a file can be installed; null when nothing. Nothing either of one that can't be. */
export const waitsFor = (item: ImportItem): string | null => {
    const found = item.found;

    if (item.reading)
        return 'Reading it';

    if (found?.type === 'bundle')
        return found.bundle.isHabbo && !found.bundle.isUnchanged && !item.replaceHabbo && !item.kept
            ? HABBOS
            : item.furniture?.make && !String(item.furniture.form.values.classname ?? '').trim()
                ? 'The furni needs a classname.'
                : null;

    if (found?.type === 'file')
        return found.file.path === null
            ? 'Say where it goes.'
            : found.file.problem ?? (found.file.isHabbo && !found.file.isUnchanged && !item.replaceHabbo ? HABBOS : null);

    if (!found || found.type === 'bubbles' || found.type === 'gamedata')
        return null;

    return !item.plan.ready ? 'Planning it' : found.type === 'room' ? roomNeeds(item.room) : null;
};

/** Whether installing the file would do nothing: the hotel has it as it is. */
export const isIdle = (item: ImportItem) => {
    const found = item.found;

    return found?.type === 'bundle'
        ? found.bundle.isUnchanged && !item.furniture?.make && item.addTo === null && !newClothingOf(item)
        : found?.type === 'file'
            ? found.file.isUnchanged
            : found?.type === 'bubbles'
                ? found.bubbles.isUnchanged
                : item.plan.idle === true;
};

const jobOf = (item: ImportItem): Job | null => {
    const found = item.found;

    switch (found?.type) {
        case 'bundle':
            return {
                type: 'bundle',
                item: item.id,
                file: item.file,
                name: found.bundle.name,
                replaceHabbo: item.replaceHabbo,
                kept: item.kept || found.bundle.isUnchanged,
                furniture: item.furniture?.make ? definitionsOf(item.furniture.form) : null,
            };
        case 'file':
            return { type: 'file', item: item.id, file: item.file, path: found.file.path!, replaceHabbo: item.replaceHabbo };
        case 'bubbles':
            return { type: 'bubbles', item: item.id, file: item.file };
        case 'pack':
            return { type: 'pack', item: item.id, file: item.file, options: optionsOf(item.pack) };
        case 'room': {
            const { categoryId, publicCategoryId } = placementOf(item.room.category);

            return {
                type: 'room',
                item: item.id,
                request: { copy: found.copy, ownerName: item.room.owner!.trim(), name: item.room.name!.trim(), categoryId: categoryId ?? 0, publicCategoryId },
            };
        }
        case 'tracks':
            return {
                type: 'tracks',
                item: item.id,
                capture: found.capture,
                only: item.skipped.size > 0 ? found.capture.tracks.map(x => String(x.id ?? '')).filter(x => !item.skipped.has(x)) : null,
            };
        case 'catalog':
            return { type: 'catalog', item: item.id, capture: found.capture, options: item.capture };
        default:
            return null;
    }
};

const canInstall = (item: ImportItem) => item.done === null && item.found !== null && item.found.type !== 'gamedata' && !isIdle(item) && waitsFor(item) === null;

/** What an install would do now: the jobs, the files they are of, and what they delete or replace that staff should hear of first. */
export const jobsOf = (items: ImportItem[], forms: Record<string, ClothingForm>) => {
    const jobs: Job[] = [];
    const ready: ImportItem[] = [];

    for (const shown of groupsOf(items)) {
        const members = isGroup(shown) ? shown.items : [ shown ];
        const form = isGroup(shown) ? formOf(forms, shown) : null;

        // The files of a pair go together: one form makes both pieces.
        if (!members.every(canInstall) || (form?.make && clothingProblem(form)))
            continue;

        ready.push(...members);
        jobs.push(...members.map(jobOf).filter(x => x !== null));

        if (isGroup(shown) && form?.make)
            jobs.push({ type: 'clothing', items: members.map(x => x.id), pieces: piecesOf(form, shown.bundles), giver: form.pieces.some(x => x.access === 'owned') ? form.giver : null });

        if (!isGroup(shown) && shown.addTo !== null && shown.found?.type === 'bundle' && shown.found.bundle.clothing)
            jobs.push({ type: 'clothing', items: [ shown.id ], pieces: [ addedTo(shown.addTo, shown.found.bundle.clothing) ], giver: null });
    }

    const habbos = ready.filter(x => x.replaceHabbo).length;
    const warnings = [
        ...ready.map(x => x.plan.deletes).filter(x => x !== undefined),
        ...(habbos > 0 ? [ `${plural(habbos, 'file')} of Habbo's ${habbos === 1 ? 'is' : 'are'} replaced, and a sync leaves the hotel's ${habbos === 1 ? 'one' : 'ones'} alone.` ] : []),
    ];

    return { jobs, ready, warnings };
};
