import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { keepBundle } from '#/api/bundles';
import { catalogCalls } from '#/api/catalog';
import { post } from '#/api/client';
import { importChatStyles } from '#/api/content';
import type { FurnitureCreated } from '#/api/gamedata';
import { keepFile, makeClothing, readImport } from '#/api/import';
import { installPack } from '#/api/packs';
import { importRewardTracks } from '#/api/rewardTracks';
import { roomCopyCalls } from '#/api/rooms';
import { namesFor } from '#/lib/importTo';
import { plural } from '#/lib/plural';
import { openZip } from '#/lib/zip';
import { NEW_CAPTURE, plansOf } from '#/pages/catalog/capture';
import { furnitureFormOf } from '#/pages/gamedata/furnitureDraft';
import { NEW_PACK_DRAFT } from '#/pages/packs/packDraft';

import type { ClothingForm } from './clothing';
import { type ImportCalls, type Job, runImport } from './install';
import { type Found, type ImportItem, NEW_ROOM } from './items';
import { recognise } from './recognise';

const startsWith = (bytes: Uint8Array, text: string) => [ ...text ].every((x, i) => bytes[i] === x.charCodeAt(0));

/** The names of a zip's files; null for a file that is none, or can't be read as one. */
const namesIn = async (file: File) => {
    try {
        return openZip(await file.arrayBuffer()).names;
    } catch {
        return null;
    }
};

/** A file's JSON; null for a file that is none. */
const jsonIn = async (file: File) => {
    try {
        return JSON.parse(await file.text()) as unknown;
    } catch {
        return null;
    }
};

/** What a file is: a pack, a room or a capture by what is in it, read here; any other as the server reads it. */
const find = async (file: File, name: string | null): Promise<Found> => {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const isZip = startsWith(head, 'PK');
    // A room and a capture are objects, whatever white space or byte order mark comes before them.
    const isObject = new TextDecoder().decode(head).trimStart().startsWith('{');
    const own = recognise(isZip ? await namesIn(file) : null, isObject ? await jsonIn(file) : null);

    if (own)
        return own;

    const { bundle, file: kept, chatStyles, gamedata } = await readImport(file, name);

    return bundle
        ? { type: 'bundle', bundle }
        : kept
            ? { type: 'file', file: kept }
            : chatStyles
                ? { type: 'bubbles', bubbles: chatStyles }
                : { type: 'gamedata', gamedata: gamedata! };
};

const furnitureOf = (found: Found) => {
    const draft = found.type === 'bundle' ? found.bundle.furniture : null;

    // A bundle furni are drawn from already is a newer picture of them, not another furni.
    return draft && { make: draft.existing.length === 0, form: furnitureFormOf(draft) };
};

const CALLS: ImportCalls = {
    keepBundle,
    keepFile,
    makeFurniture: input => post<FurnitureCreated>('/gamedata/furniture', input),
    makeClothing,
    importBubbles: async (file) => {
        const { added, updated } = await importChatStyles(file);

        return `Took in ${plural(added + updated, 'chat bubble')}, ${added.toLocaleString()} of them new.`;
    },
    installPack,
    buildRoom: roomCopyCalls.build,
    importTracks: async (capture, only) => {
        const result = await importRewardTracks({ capture, only });

        return `Imported ${result.tracks.filter(x => x.action !== 'unchanged').map(x => x.id).join(', ')}.`;
    },
    importCatalog: async (capture, options) => {
        const plans = plansOf(await catalogCalls.importCapture({ capture, ...options }));
        const sum = (of: (plan: (typeof plans)[number]) => number) => plans.reduce((total, x) => total + of(x), 0).toLocaleString();

        return `Imported: ${sum(x => x.offersAdded)} offers added and ${sum(x => x.offersChanged)} changed.${plans.some(x => x.published) ? ' It is live.' : ' Look it over in the catalog, then publish.'}`;
    },
};

/** The files dropped on the Import page: read one after the other, changed by staff, and installed together. */
export const useImport = () => {
    const [ items, setItems ] = useState<ImportItem[]>([]);
    const [ forms, setForms ] = useState<Record<string, ClothingForm>>({});
    const [ installing, setInstalling ] = useState(false);
    const queryClient = useQueryClient();
    const next = useRef(1);
    const queue = useRef<Promise<void>>(Promise.resolve());

    const change = (id: number, to: Partial<ImportItem>) => setItems(current => current.map(x => (x.id === id ? { ...x, ...to } : x)));

    // One at a time, in the order they were dropped: a large library converts on the server.
    const read = (id: number, file: File, name: string | null) => {
        queue.current = queue.current.then(async () => {
            try {
                const found = await find(file, name);

                change(id, { reading: false, found, furniture: furnitureOf(found) });
            } catch (error) {
                change(id, { reading: false, found: null, error });
            }
        });
    };

    /** Adds files, `to` what the page was opened for (`lib/importTo.ts`); what is left of it for the next. */
    const add = (files: Iterable<File>, to: string | null) => {
        const dropped = [ ...files ];
        const { names, left } = namesFor(to, dropped.map(x => x.name));
        const fresh = dropped.map((file, i): ImportItem => ({
            id: next.current++,
            file,
            name: names[i]!,
            reading: true,
            found: null,
            error: null,
            replaceHabbo: false,
            furniture: null,
            addTo: null,
            pack: NEW_PACK_DRAFT,
            capture: NEW_CAPTURE,
            skipped: new Set(),
            room: NEW_ROOM,
            plan: { ready: false },
            kept: false,
            made: null,
            built: null,
            report: null,
            done: null,
        }));

        setItems(current => [ ...current, ...fresh ]);

        for (const item of fresh)
            read(item.id, item.file, item.name);

        return left;
    };

    /** Reads the file again as if it had this name: a bundle's, or a picture's or sound's path. */
    const rename = (item: ImportItem, name: string) => {
        change(item.id, { name, reading: true, error: null, replaceHabbo: false, addTo: null, kept: false });
        read(item.id, item.file, name);
    };

    /** Takes files off the page. A furni made of one still gives the clothing that was to be given by it. */
    const remove = (gone: ImportItem[]) => {
        const without = (form: ClothingForm): ClothingForm => {
            const giver = form.giver?.from === 'import' ? form.giver.item : null;
            const item = gone.find(x => x.id === giver);

            return item ? { ...form, giver: item.made && { from: 'hotel', id: item.made.ids[0]!, name: item.made.definition.className } } : form;
        };

        setItems(current => current.filter(x => !gone.some(y => y.id === x.id)));
        setForms(current => Object.fromEntries(Object.entries(current).map(([ key, form ]) => [ key, without(form) ])));
    };

    const install = async (jobs: Job[]) => {
        setInstalling(true);

        const touched = new Set(jobs.flatMap(x => (x.type === 'clothing' ? x.items : [ x.item ])));
        const made = new Map(items.flatMap(x => (x.made ? [ [ x.id, x.made ] as const ] : [])));

        setItems(current => current.map(x => (touched.has(x.id) ? { ...x, error: null } : x)));

        try {
            // What a clothing job after it did is the last word, a failure too.
            await runImport(jobs, CALLS, (id, outcome) => change(id, outcome.error === undefined ? outcome : { ...outcome, done: null }), made);
        } finally {
            setInstalling(false);
            // It may have changed anything the panel shows, the plans of the files that are left too.
            void queryClient.invalidateQueries();
        }
    };

    return {
        items,
        forms,
        installing,
        add,
        change,
        rename,
        install,
        setForm: (key: string, form: ClothingForm) => setForms(current => ({ ...current, [key]: form })),
        remove,
    };
};
