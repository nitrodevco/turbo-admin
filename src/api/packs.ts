import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { saveFile } from '#/lib/download';

import { postForm } from './bundles';
import { api, apiBlob, post } from './client';

/**
 * What an install does with one item of a pack, or what the hotel holds of it: `given` (added),
 * `updated`, `adopted` (the hotel had an equal row), `kept` (the hotel's row differs and stays),
 * `waiting` (it names something the hotel lacks), `refused`, `removed` (staff deleted it and it
 * stays deleted), `unchanged`, `dropped` (the pack no longer has it; its row stays) or `pruned`
 * (the pack no longer has it, and its row was deleted as staff asked).
 */
export type PackOutcome = 'given' | 'updated' | 'adopted' | 'kept' | 'waiting' | 'refused' | 'removed' | 'unchanged' | 'dropped' | 'pruned';

/**
 * Why an item is staff's to choose over: they changed what the pack gave (the pack's value goes
 * in unless they untick it), the hotel has a row of its own there, or staff deleted it (both stay
 * as they are unless they tick it).
 */
export type PackConflict = 'staff-changed' | 'hotels-own' | 'staff-removed';

export interface PackItem {
    key: string;
    outcome: PackOutcome;
    /** The id of the hotel's row, once it has one. */
    targetId: string | null;
    /** What a waiting item names that the hotel lacks. */
    missing: string[];
    /** Why it was refused or kept. */
    reason: string | null;
    conflict: PackConflict | null;
    /** What the hotel has and what the pack brings, as JSON or what stands for a file; null for a deleted row. */
    hotelValue: string | null;
    packValue: string | null;
}

/** One section of a pack: its items, the ones that could not be read, and why the whole section failed. */
export interface PackSection {
    section: string;
    title: string;
    items: PackItem[];
    faults: { item: string; why: string }[];
    error: string | null;
}

/** A plan, what an install did, or what the hotel holds of a pack; `summary` says it in a line. */
export interface PackReport {
    version: string | null;
    summary: string;
    sections: PackSection[];
    /** The player its rooms are built for, as staff named them; null for the hotel's owner. */
    roomOwner: string | null;
}

/** What an install did, or its plan. `replaces` is the version the hotel had of the pack. */
export interface PackResult {
    ok: boolean;
    message: string;
    key: string | null;
    name: string | null;
    version: string | null;
    author: string | null;
    replaces: string | null;
    report: PackReport | null;
}

/** A pack the hotel has, and how many of its items the hotel holds, wait, were refused and were deleted by staff. */
export interface Pack {
    key: string;
    name: string;
    version: string;
    author: string;
    /** The version whose install last came to its end: another than `version`, or null, when a section failed. */
    installedVersion: string | null;
    installedAt: string;
    /** Whether the server still has its files, which installing it again reads. */
    hasFiles: boolean;
    held: number;
    waiting: number;
    refused: number;
    removed: number;
}

export interface PacksResponse {
    packs: Pack[];
    /** Whether the viewer may install any kind of content at all. */
    canInstall: boolean;
}

/** What staff chose where the hotel differs from the pack, by section and then item: true takes the pack's value. */
export type PackChoices = Record<string, Record<string, boolean>>;

/** How a pack is installed: what staff choose on its plan. */
export interface PackInstallOptions {
    choices: PackChoices;
    /** Whose its rooms become, by name: null for whoever was named before, empty for the hotel's owner. */
    roomOwner: string | null;
    /** Its rooms are built without what the hotel lacks, rather than waiting for them. */
    roomsWithoutMissingFurni: boolean;
    /** The catalog page a new page of its goes under when the pack names none the hotel has: null makes it a tab. */
    catalogParentId: number | null;
    /** The catalog is published once its pages are saved, every unpublished edit with them. */
    publishCatalog: boolean;
    /** What it gave before and no longer has is deleted, where still as given and its section allows. */
    prune: boolean;
}

/** A kind of content this server installs from packs, and what the staff member may do with it. */
export interface PackSectionInfo {
    name: string;
    title: string;
    /** May install a pack that brings it. */
    canInstall: boolean;
    /** May put the hotel's rows of it into a new pack. */
    canExport: boolean;
    /** Whether its rows are offered to choose from; those of one that is not (rooms) are named by id. */
    listed: boolean;
}

/** The hotel's rows of one section to put into a new pack: those under `keys`, or all of them (null). */
export interface PackSelection {
    section: string;
    keys: string[] | null;
}

/** One of the hotel's rows a new pack can take: what it is called where its key doesn't say, and the key of the row it is under (a catalog page's parent). */
export interface PackRow {
    key: string;
    name: string | null;
    parent: string | null;
}

/** What a new pack would hold: the rows chosen and the hotel's own they use, and what they use that the pack only names. */
export interface PackDraftResponse {
    sections: PackDraftSection[];
    named: string[];
}

export interface PackDraftSection {
    name: string;
    title: string;
    rows: PackDraftRow[];
}

/** A row of it; `for` is the row that uses it, null for one staff chose. */
export interface PackDraftRow {
    key: string;
    name: string | null;
    for: string | null;
}

export interface PackMakeRequest {
    key: string;
    name: string;
    version: string;
    author: string | null;
    content: PackSelection[];
}

const PACKS_KEY = [ 'packs' ];

/** What a plan is cached under, apart from the packs: an install must not plan again behind its own answer. */
export const PACK_PLAN_KEY = 'pack-plan';

export const usePacks = () => useQuery({ queryKey: PACKS_KEY, queryFn: () => api<PacksResponse>('/packs') });

/** One pack with what the hotel holds of it; read while its row is open. */
export const usePack = (key: string) => useQuery({
    queryKey: [ ...PACKS_KEY, 'installed', key ],
    queryFn: () => api<{ pack: Pack; ledger: PackReport }>(`/packs/installed/${encodeURIComponent(key)}`),
});

/** A pack as the upload routes take it, with how it is installed. */
const packForm = (file: File, options: PackInstallOptions) => {
    const form = new FormData();

    form.append('file', file);
    form.append('options', JSON.stringify(options));

    return form;
};

/** A pack to install: a zip chosen from disk, or one the hotel has, from the files the server keeps of it. */
export type PackSource = File | Pack;

const isFile = (source: PackSource): source is File => source instanceof File;

/** What installing the pack would do, item by item: nothing is installed. */
export const planPack = (source: PackSource, options: PackInstallOptions) =>
    isFile(source)
        ? postForm<PackResult>('/packs/plan', packForm(source, options))
        : post<PackResult>(`/packs/installed/${encodeURIComponent(source.key)}/plan`, options);

export const installPack = (source: PackSource, options: PackInstallOptions) =>
    isFile(source)
        ? postForm<PackResult>('/packs/install', packForm(source, options))
        : post<PackResult>(`/packs/installed/${encodeURIComponent(source.key)}/install`, options);

/** Installs a pack. It may change anything the panel shows, so everything but the plan itself is read again. */
export const useInstallPack = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ source, options }: { source: PackSource; options: PackInstallOptions }) => installPack(source, options),
        onSettled: () => void queryClient.invalidateQueries({ predicate: query => query.queryKey[0] !== PACK_PLAN_KEY }),
    });
};

/** The kinds of content this server installs from packs. */
export const usePackSections = () => useQuery({
    queryKey: [ ...PACKS_KEY, 'sections' ],
    queryFn: () => api<PackSectionInfo[]>('/packs/sections'),
});

/** The hotel's rows of one section, to choose from for a new pack. */
export const usePackRows = (section: string) => useQuery({
    queryKey: [ ...PACKS_KEY, 'sections', section ],
    queryFn: async () => (await api<{ section: string; rows: PackRow[] }>(`/packs/sections/${encodeURIComponent(section)}`)).rows,
});

/** What a pack of these rows would hold; the one before stays up while it is asked for. Nothing is made. */
export const usePackContents = (content: PackSelection[]) => useQuery({
    queryKey: [ ...PACKS_KEY, 'contents', content ],
    queryFn: () => post<PackDraftResponse>('/packs/make/plan', { content }),
    enabled: content.length > 0,
    placeholderData: keepPreviousData,
});

/** Makes a pack of the hotel's own rows and what they use, and hands the zip to the browser. */
export const downloadPack = async (request: PackMakeRequest) =>
    saveFile(await apiBlob('/packs/make', request), `${request.key}-${request.version}.zip`);
