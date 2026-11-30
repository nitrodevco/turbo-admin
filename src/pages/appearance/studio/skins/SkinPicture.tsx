import { useEffect, useRef, useState } from 'react';

import type { SkinEntry, SkinSprite, ThemeSheet } from '#/api/windows';
import { cx } from '#/lib/cx';

/**
 * A skin drawn as the client draws it, near enough to tell its styles apart at a glance, as
 * nitro-studio's style cards are: each nine-sliced sprite stretched to a box the size of the part in
 * a window (a button 80 wide, a window 150 by 96) - or its nine pieces laid as a grid, or its three
 * end to end (a scrollbar's) - the base (a state's art, else the `layer`) tinted in the skin's colour
 * with what is drawn untinted over it (a state's overlay, a window's `plain` and `overlay`), an icon
 * cut from its set. A sprite the theme replaced is drawn with its replacement.
 */

/** The box a part is drawn in: its width and height, 0 for the sprite's own along that side. */
const SAMPLES: Record<string, [ number, number ]> = {
    frame: [ 150, 96 ],
    border: [ 96, 56 ],
    region: [ 96, 56 ],
    contentArea: [ 110, 56 ],
    bubble: [ 110, 56 ],
    tooltip: [ 90, 26 ],
    tabContent: [ 110, 56 ],
    header: [ 120, 0 ],
    button: [ 80, 0 ],
    buttonThick: [ 90, 0 ],
    containerButton: [ 80, 0 ],
    buttonGroupLeft: [ 48, 0 ],
    buttonGroupCenter: [ 48, 0 ],
    buttonGroupRight: [ 48, 0 ],
    tabButton: [ 64, 0 ],
    tabContext: [ 120, 0 ],
    droplist: [ 100, 0 ],
    droplistItem: [ 100, 0 ],
    dropmenu: [ 100, 0 ],
    dropmenuItem: [ 100, 0 ],
    scrollbarSliderTrackVertical: [ 0, 72 ],
    scrollbarSliderBarVertical: [ 0, 40 ],
    scrollbarSliderTrackHorizontal: [ 72, 0 ],
    scrollbarSliderBarHorizontal: [ 40, 0 ],
};

/** The images drawn from, loaded once each: the theme sheet, and each replacement. */
const images = new Map<string, Promise<HTMLImageElement>>();

const imageOf = (url: string) => {
    let loading = images.get(url);

    if (!loading) {
        loading = new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();

            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error(`Could not load ${url}`));
            image.src = url;
        });
        images.set(url, loading);
        // A replacement that failed is tried again the next time it is drawn.
        loading.catch(() => images.delete(url));
    }

    return loading;
};

/** Where a sprite is drawn from: its image, and its box there. */
interface Source {
    image: HTMLImageElement;
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A sprite's source: its replacement whole, else its frame on the sheet (and the part of it its `rect` names). */
const sourceOf = async (sheet: ThemeSheet, sprite: SkinSprite, replaced: Readonly<Record<string, string>>): Promise<Source | null> => {
    const replacement = replaced[sprite.overlay];

    if (replacement) {
        try {
            const image = await imageOf(replacement);

            return { image, x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
        } catch {
            // The replacement can't be loaded: the sheet's own is drawn in its place.
        }
    }

    const frame = sheet.frames[sprite.sprite];

    if (!frame) return null;

    return { image: await imageOf(sheet.url), x: frame.x + (sprite.rect?.x ?? 0), y: frame.y + (sprite.rect?.y ?? 0), width: sprite.rect?.width ?? frame.w, height: sprite.rect?.height ?? frame.h };
};

/** A source drawn into a box, nine-sliced when it has a slice (its corners kept, its edges and middle stretched). */
const drawInto = (context: CanvasRenderingContext2D, source: Source, slice: SkinSprite['slice'], x: number, y: number, width: number, height: number) => {
    if (!slice || ((source.width === width) && (source.height === height))) {
        context.drawImage(source.image, source.x, source.y, source.width, source.height, x, y, width, height);

        return;
    }

    const { left, top, right, bottom } = slice;
    const columns = [ [ 0, left, 0, left ], [ left, source.width - left - right, left, width - left - right ], [ source.width - right, right, width - right, right ] ];
    const rows = [ [ 0, top, 0, top ], [ top, source.height - top - bottom, top, height - top - bottom ], [ source.height - bottom, bottom, height - bottom, bottom ] ];

    for (const [ sx, sw, dx, dw ] of columns) {
        for (const [ sy, sh, dy, dh ] of rows) {
            if (sw! > 0 && sh! > 0 && dw! > 0 && dh! > 0) context.drawImage(source.image, source.x + sx!, source.y + sy!, sw!, sh!, x + dx!, y + dy!, dw!, dh!);
        }
    }
};

/** A tinted copy of what `paint` draws (multiplied by the colour, its own alpha kept), as the client tints a skin's base layer. */
const tinted = (paint: (context: CanvasRenderingContext2D) => void, width: number, height: number, colour: string) => {
    const canvasOf = () => {
        const canvas = document.createElement('canvas');

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d')!;

        context.imageSmoothingEnabled = false;

        return { canvas, context };
    };
    // The art drawn once, as its own shape: the mask is applied in one go, since each of a nine-slice's
    // draws in `destination-in` would clear all but its own piece.
    const shape = canvasOf();
    const out = canvasOf();

    paint(shape.context);
    out.context.drawImage(shape.canvas, 0, 0);
    out.context.globalCompositeOperation = 'multiply';
    out.context.fillStyle = colour;
    out.context.fillRect(0, 0, width, height);
    out.context.globalCompositeOperation = 'destination-in';
    out.context.drawImage(shape.canvas, 0, 0);

    return out.canvas;
};

interface Drawn {
    sprite: SkinSprite;
    source: Source;
}

/**
 * A layer of a skin, however its art is cut: one sprite (nine-sliced when it has a slice), nine
 * pieces laid as a grid (corners at their size, edges and middle stretched), or three end to end
 * along the part (a scrollbar's).
 */
type Layer = { kind: 'one'; one: Drawn } | { kind: 'grid'; pieces: Drawn[] } | { kind: 'line'; pieces: Drawn[] };

/** The size a layer is drawn at in a box of the part's sample size (0: its own along that side). */
const sizeOf = (layer: Layer, sample: [ number, number ], vertical: boolean): [ number, number ] => {
    const [ width, height ] = sample;

    if (layer.kind === 'one') {
        const { source, sprite } = layer.one;

        return sprite.slice ? [ Math.max(width, source.width), Math.max(height, source.height) ] : [ source.width, source.height ];
    }

    if (layer.kind === 'grid') {
        const [ topLeft, , topRight, , , , bottomLeft ] = layer.pieces;
        const least: [ number, number ] = [ topLeft!.source.width + topRight!.source.width + 4, topLeft!.source.height + bottomLeft!.source.height + 4 ];

        return [ Math.max(width || least[0], least[0]), Math.max(height || least[1], least[1]) ];
    }

    const across = Math.max(...layer.pieces.map(piece => (vertical ? piece.source.width : piece.source.height)));
    const ends = vertical ? layer.pieces[0]!.source.height + layer.pieces.at(-1)!.source.height : layer.pieces[0]!.source.width + layer.pieces.at(-1)!.source.width;
    const along = Math.max((vertical ? height : width) || 0, ends + 8);

    return vertical ? [ across, along ] : [ along, across ];
};

/** A layer drawn into a box from the top left. */
const paintLayer = (context: CanvasRenderingContext2D, layer: Layer, width: number, height: number, vertical: boolean) => {
    if (layer.kind === 'one') {
        drawInto(context, layer.one.source, layer.one.sprite.slice, 0, 0, width, height);

        return;
    }

    if (layer.kind === 'grid') {
        const [ topLeft, top, topRight, left, middle, right, bottomLeft, bottom, bottomRight ] = layer.pieces.map(piece => piece.source) as Source[];
        const leftWidth = topLeft!.width;
        const rightWidth = topRight!.width;
        const topHeight = topLeft!.height;
        const bottomHeight = bottomLeft!.height;
        const midWidth = width - leftWidth - rightWidth;
        const midHeight = height - topHeight - bottomHeight;

        drawInto(context, topLeft!, undefined, 0, 0, leftWidth, topHeight);
        drawInto(context, top!, undefined, leftWidth, 0, midWidth, topHeight);
        drawInto(context, topRight!, undefined, width - rightWidth, 0, rightWidth, topHeight);
        drawInto(context, left!, undefined, 0, topHeight, leftWidth, midHeight);
        drawInto(context, middle!, undefined, leftWidth, topHeight, midWidth, midHeight);
        drawInto(context, right!, undefined, width - rightWidth, topHeight, rightWidth, midHeight);
        drawInto(context, bottomLeft!, undefined, 0, height - bottomHeight, leftWidth, bottomHeight);
        drawInto(context, bottom!, undefined, leftWidth, height - bottomHeight, midWidth, bottomHeight);
        drawInto(context, bottomRight!, undefined, width - rightWidth, height - bottomHeight, rightWidth, bottomHeight);

        return;
    }

    const first = layer.pieces[0]!.source;
    const last = layer.pieces.length > 2 ? layer.pieces.at(-1)!.source : undefined;
    const middle = (layer.pieces.length > 2 ? layer.pieces.slice(1, -1) : layer.pieces.slice(1)).map(piece => piece.source);
    const firstSize = vertical ? first.height : first.width;
    const lastSize = last ? (vertical ? last.height : last.width) : 0;

    if (vertical) {
        drawInto(context, first, undefined, 0, 0, first.width, firstSize);
        for (const piece of middle) drawInto(context, piece, undefined, 0, firstSize, piece.width, height - firstSize - lastSize);
        if (last) drawInto(context, last, undefined, 0, height - lastSize, last.width, lastSize);
    } else {
        drawInto(context, first, undefined, 0, 0, firstSize, first.height);
        for (const piece of middle) drawInto(context, piece, undefined, firstSize, 0, width - firstSize - lastSize, piece.height);
        if (last) drawInto(context, last, undefined, width - lastSize, 0, lastSize, last.height);
    }
};

/** A look drawn: its size, and how to paint it onto a canvas that size. */
const layoutOf = async (skin: SkinEntry, look: string, sheet: ThemeSheet, replaced: Readonly<Record<string, string>>) => {
    const vertical = /Vertical$/.test(skin.component);
    const sample = SAMPLES[skin.component] ?? [ 0, 0 ];
    const resolve = async (sprite: SkinSprite): Promise<Drawn | null> => {
        const source = await sourceOf(sheet, sprite, replaced);

        return source ? { sprite, source } : null;
    };
    // The layer a part name holds: its one sprite, or its pieces (nine as a grid, two or three end to end).
    const layerOf = async (part: string): Promise<Layer | null> => {
        const one = skin.sprites.find(sprite => sprite.part === part);

        if (one) {
            const drawn = await resolve(one);

            return drawn ? { kind: 'one', one: drawn } : null;
        }

        const pieces = skin.sprites.filter(sprite => sprite.part.startsWith(`${part}.pieces.`)).sort((a, b) => a.part.localeCompare(b.part, undefined, { numeric: true }));

        if (pieces.length !== 9 && pieces.length !== 3 && pieces.length !== 2) return null;

        const drawn = await Promise.all(pieces.map(resolve));

        if (drawn.some(piece => !piece)) return null;

        return pieces.length === 9 ? { kind: 'grid', pieces: drawn as Drawn[] } : { kind: 'line', pieces: drawn as Drawn[] };
    };

    // An icon of a set: cut out, at its size.
    if (look.startsWith('icons.')) {
        const icon = await layerOf(look);

        if (!icon || icon.kind !== 'one') return null;

        const { source } = icon.one;

        return { width: source.width, height: source.height, paint: (context: CanvasRenderingContext2D) => drawInto(context, source, undefined, 0, 0, source.width, source.height) };
    }

    // The base: a state's art (a button's, a tab's, a scrollbar's) or the skin's layer (a window's, a box's), tinted in its colour;
    // over it what is drawn untinted - a state's overlay (a scrollbar's grip, a button's shine), a window's plain and overlay.
    const hasStates = skin.sprites.some(sprite => sprite.part.startsWith('states.'));
    const base = hasStates ? await layerOf(`states.${look}`) : await layerOf('layer');
    const over = (await Promise.all(hasStates ? [ layerOf(`overlays.${look}`) ] : [ layerOf('plain'), layerOf('overlay') ])).filter((layer): layer is Layer => !!layer);
    // A skin with neither: the first sprite it has that is whole.
    const lone = !base && !over.length ? skin.sprites.find(sprite => !/pieces|icons\./.test(sprite.part)) : undefined;
    const loneDrawn = lone ? await resolve(lone) : null;
    const bottom: Layer | null = base ?? (loneDrawn ? { kind: 'one', one: loneDrawn } : null);
    const layers = [ ...(bottom ? [ bottom ] : []), ...over ];

    if (!layers.length) return null;

    const [ width, height ] = sizeOf(layers[0]!, sample, vertical);

    return {
        width,
        height,
        paint: (context: CanvasRenderingContext2D) => {
            for (const layer of layers) {
                const isBase = layer === base;
                // A grip or a shine smaller than the part sits in its middle; anything else fills the box.
                const [ ownWidth, ownHeight ] = !isBase && layer.kind === 'one' && !layer.one.sprite.slice ? [ layer.one.source.width, layer.one.source.height ] : [ width, height ];
                const x = Math.round((width - ownWidth) / 2);
                const y = Math.round((height - ownHeight) / 2);

                context.save();
                context.translate(x, y);

                if (isBase && skin.tintColor) context.drawImage(tinted(each => paintLayer(each, layer, ownWidth, ownHeight, vertical), ownWidth, ownHeight, skin.tintColor), 0, 0);
                else paintLayer(context, layer, ownWidth, ownHeight, vertical);

                context.restore();
            }
        },
    };
};

/**
 * A skin's look, drawn on a canvas at a whole multiple of its size (pixel art is never blurred or
 * drawn smaller): as big as fits `fit` (a box in CSS pixels), up to `most` times.
 */
export const SkinPicture = ({ skin, look, sheet, replaced, fit, most = 3, className }: {
    skin: SkinEntry;
    look: string;
    sheet: ThemeSheet | undefined;
    replaced: Readonly<Record<string, string>>;
    fit: { width: number; height: number };
    most?: number;
    className?: string;
}) => {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [ size, setSize ] = useState<{ width: number; height: number } | null>(null);
    const [ failed, setFailed ] = useState(false);
    const replacedKey = JSON.stringify(skin.sprites.map(sprite => replaced[sprite.overlay] ?? ''));

    useEffect(() => {
        if (!sheet) return;

        let gone = false;

        void layoutOf(skin, look, sheet, replaced).then((layout) => {
            const element = canvas.current;

            if (gone || !element) return;

            if (!layout) {
                setFailed(true);

                return;
            }

            element.width = layout.width;
            element.height = layout.height;

            const context = element.getContext('2d')!;

            context.imageSmoothingEnabled = false;
            context.clearRect(0, 0, layout.width, layout.height);
            layout.paint(context);
            setFailed(false);
            setSize({ width: layout.width, height: layout.height });
        }, () => !gone && setFailed(true));

        return () => {
            gone = true;
        };
        // The replacements by value: a new object each render is not new art.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ skin, look, sheet, replacedKey ]);

    const scale = size ? Math.max(1, Math.min(most, Math.floor(Math.min(fit.width / size.width, fit.height / size.height)))) : 1;

    if (failed) return <span className={cx('grid size-8 place-items-center rounded border border-dashed border-line text-2xs text-muted', className)} title="Its art is not on the theme sheet">?</span>;

    return (
        <canvas
            ref={canvas}
            aria-hidden
            className={cx('shrink-0 [image-rendering:pixelated]', !size && 'opacity-0', className)}
            style={size ? { width: Math.min(size.width * scale, fit.width), height: 'auto', maxHeight: fit.height } : { width: 1, height: 1 }}
        />
    );
};

/** One sprite at its size, cut from the sheet (or its replacement, whole), up to `most` times as big as fits `fit`. */
export const SpritePicture = ({ sprite, sheet, replacement, fit, most = 3 }: { sprite: Pick<SkinSprite, 'sprite' | 'rect'>; sheet: ThemeSheet | undefined; replacement?: string; fit: { width: number; height: number }; most?: number }) => {
    const frame = sheet?.frames[sprite.sprite];

    if (replacement) return <img src={replacement} alt="" className="max-h-full max-w-full object-contain [image-rendering:pixelated]" style={{ maxWidth: fit.width, maxHeight: fit.height }} />;

    if (!sheet || !frame) return <span className="inline-block size-8 rounded border border-dashed border-line" />;

    const x = frame.x + (sprite.rect?.x ?? 0);
    const y = frame.y + (sprite.rect?.y ?? 0);
    const width = sprite.rect?.width ?? frame.w;
    const height = sprite.rect?.height ?? frame.h;
    const fits = Math.min(fit.width / width, fit.height / height);
    const scale = fits >= 1 ? Math.min(most, Math.floor(fits)) : fits;

    return (
        <span className="inline-block shrink-0 overflow-hidden [image-rendering:pixelated]" style={{ width: width * scale, height: height * scale }} title={`${width}×${height}`}>
            <span className="block origin-top-left" style={{ width, height, background: `url(${sheet.url}) -${x}px -${y}px`, transform: `scale(${scale})` }} />
        </span>
    );
};
