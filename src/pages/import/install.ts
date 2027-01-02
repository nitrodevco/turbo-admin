import type { FurnitureCreated } from '#/api/gamedata';
import type { ClothingPieceRequest } from '#/api/import';
import type { PackInstallOptions, PackReport, PackResult } from '#/api/packs';
import type { RoomCopyBuilt, RoomCopyRequest } from '#/api/rooms';
import type { CaptureOptions } from '#/pages/catalog/capture';

import type { Giver } from './clothing';

/** A definition to make of a furniture bundle (`definitionsOf`). */
export interface DefinitionInput {
    type: 'floor' | 'wall';
    fields: Record<string, unknown>;
    colors: number[];
}

/** One thing an import does, for the file or files it is of. */
export type Job
    = | { type: 'bundle'; item: number; file: File; name: string; replaceHabbo: boolean; /** Kept by an earlier try. */ kept: boolean; furniture: DefinitionInput | null }
        | { type: 'file'; item: number; file: File; path: string; replaceHabbo: boolean }
        | { type: 'clothing'; items: number[]; pieces: ClothingPieceRequest[]; giver: Giver | null }
        | { type: 'bubbles'; item: number; file: File }
        | { type: 'pack'; item: number; file: File; options: PackInstallOptions }
        | { type: 'room'; item: number; request: RoomCopyRequest }
        | { type: 'tracks'; item: number; capture: unknown; only: string[] | null }
        | { type: 'catalog'; item: number; capture: unknown; options: CaptureOptions };

/** The server calls an import is made of, each as its own page makes it; the text is what it did. */
export interface ImportCalls {
    keepBundle: (file: File, name: string, replaceHabbo: boolean) => Promise<unknown>;
    keepFile: (file: File, path: string, replaceHabbo: boolean) => Promise<unknown>;
    makeFurniture: (input: DefinitionInput) => Promise<FurnitureCreated>;
    makeClothing: (pieces: ClothingPieceRequest[], furnitureId: number | null) => Promise<number[]>;
    importBubbles: (file: File) => Promise<string>;
    installPack: (file: File, options: PackInstallOptions) => Promise<PackResult>;
    buildRoom: (request: RoomCopyRequest) => Promise<RoomCopyBuilt>;
    importTracks: (capture: unknown, only: string[] | null) => Promise<string>;
    importCatalog: (capture: unknown, options: CaptureOptions) => Promise<string>;
}

/** What became of a file: `kept` and `made` are so whether or not the rest of it failed. */
export interface Outcome {
    kept?: boolean;
    made?: FurnitureCreated;
    built?: RoomCopyBuilt;
    /** What a pack's install did, item by item. */
    report?: PackReport | null;
    done?: string;
    error?: unknown;
}

/**
 * What goes before what, whatever order the files were dropped in: a piece of clothing names its
 * bundle's parts and the furni that gives it; a pack's achievements show badges, and its pages and a
 * capture's sell furni; a room holds what furni there are by then.
 */
const ORDER: Job['type'][] = [ 'bundle', 'file', 'bubbles', 'clothing', 'pack', 'room', 'tracks', 'catalog' ];

/** The furni's id a piece is given by; throws when it was to be made here and was not. */
const giverId = (giver: Giver | null, made: ReadonlyMap<number, FurnitureCreated>) => {
    if (giver?.from !== 'import')
        return giver?.id ?? null;

    const furni = made.get(giver.item);

    if (!furni)
        throw new Error('The furni that gives it was not made.');

    return furni.ids[0]!;
};

/**
 * Does the jobs one after the other, and tells what became of each file as it is known. One that
 * fails keeps what depends on it from being done, and nothing else. `made` has the furni of an
 * earlier try, by file, which are not made again.
 */
export const runImport = async (jobs: Job[], calls: ImportCalls, tell: (item: number, outcome: Outcome) => void, made: Map<number, FurnitureCreated> = new Map()) => {
    const failed = new Set<number>();

    const keep = async (job: Extract<Job, { type: 'bundle' }>) => {
        if (!job.kept) {
            await calls.keepBundle(job.file, job.name, job.replaceHabbo);
            tell(job.item, { kept: true });
        }

        if (!job.furniture || made.has(job.item))
            return;

        const furni = await calls.makeFurniture(job.furniture);

        made.set(job.item, furni);
        tell(job.item, { made: furni });
    };

    const dress = (job: Extract<Job, { type: 'clothing' }>) => {
        if (job.items.some(x => failed.has(x)))
            throw new Error('The other file was not kept, so no piece was made.');

        return calls.makeClothing(job.pieces, giverId(job.giver, made));
    };

    const run = async (job: Job): Promise<string> => {
        switch (job.type) {
            case 'bundle':
                await keep(job);

                return 'Kept.';
            case 'file':
                await calls.keepFile(job.file, job.path, job.replaceHabbo);

                return `Kept as ${job.path}.`;
            case 'clothing': {
                const ids = await dress(job);

                return `Kept, and made ${ids.length === 1 ? 'the piece' : 'the pieces'} ${ids.join(', ')}.`;
            }
            case 'bubbles':
                return calls.importBubbles(job.file);
            case 'room': {
                const built = await calls.buildRoom(job.request);

                tell(job.item, { built });

                const lacked = built.plan.missing.reduce((sum, x) => sum + x.count, 0);

                return `Built ${built.name}, room ${built.roomId}.${lacked > 0 ? ` ${lacked.toLocaleString()} furni this hotel doesn't have were left out.` : ''}`;
            }
            case 'pack': {
                const result = await calls.installPack(job.file, job.options);
                const broken = result.report?.sections.filter(x => x.error !== null) ?? [];

                // What went in stays; installing it again does the rest.
                if (broken.length > 0)
                    throw new Error(`Only part of it was installed. ${broken.map(x => `${x.title}: ${x.error}`).join(' ')}`);

                tell(job.item, { report: result.report });

                return result.message;
            }
            case 'tracks':
                return calls.importTracks(job.capture, job.only);
            case 'catalog':
                return calls.importCatalog(job.capture, job.options);
        }
    };

    for (const job of [ ...jobs ].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))) {
        const items = job.type === 'clothing' ? job.items : [ job.item ];

        try {
            const done = await run(job);

            for (const item of items)
                tell(item, { done });
        } catch (error) {
            // One that failed before says why already.
            for (const item of items.filter(x => !failed.has(x))) {
                failed.add(item);
                tell(item, { error });
            }
        }
    }
};
