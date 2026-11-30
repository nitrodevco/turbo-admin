import { Images, X } from 'lucide-react';
import { useState } from 'react';

import { bundleImageUrl, type ImageAccept, mediaFilePath, shapeOfValue, useMediaFind } from '#/api/media';
import { bundleOfPicture } from '#/lib/bundleNames';
import { cx } from '#/lib/cx';

import { ImagePicker, MediaThumb } from './ImagePicker';
import { Badge, FIELD_LOOK, IconButton } from './ui';

/**
 * A field that holds a picture: what it holds, drawn beside its value, and a button that opens
 * the image picker to choose another - so the value is picked, never typed. `resolve` draws a value
 * the media library doesn't know, as the client would find it; `preview={false}` for a field that
 * draws its picture itself. `own` is what it shows, greyed, while it holds none: the picture the
 * thing draws of its own (a window's bitmap, as its template names it). A bitmap of a bundle the
 * field takes (`accept.bundles`) is drawn out of that bundle.
 */
export const ImageInput = ({ id, value, own, onChange, accept, disabled, resolve, preview = true, title, className }: {
    id?: string;
    value: string;
    own?: string;
    onChange: (value: string) => void;
    accept: ImageAccept;
    disabled?: boolean;
    resolve?: (value: string) => string | null;
    preview?: boolean;
    title?: string;
    className?: string;
}) => {
    const [ open, setOpen ] = useState(false);
    const text = value.trim();
    const shown = text || (own?.trim() ?? '');
    const owned = !text && !!shown;
    const library = accept.bundles ? bundleOfPicture(shown, accept.bundles) : null;
    const shape = library ? null : shapeOfValue(shown, accept);
    const found = useMediaFind(shape?.key ?? null, shape?.value ?? '', accept.plugin);
    const url = library ? bundleImageUrl(library, shown) : (found.data ? mediaFilePath(found.data) : null) ?? (shown && resolve ? resolve(shown) : null);

    return (
        <div className={cx('flex min-w-0 items-center gap-2', className)}>
            {preview && <MediaThumb url={url || null} className="size-10 border border-line" />}
            <button
                id={id}
                type="button"
                disabled={disabled}
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
                data-testid="image-input"
                title={owned ? `${shown}: its own picture. Pick another to change it.` : (shown || undefined)}
                className={cx('flex min-h-10 min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left text-base sm:min-h-8 sm:text-ui', FIELD_LOOK)}
            >
                <Images className="size-4 shrink-0 text-muted" aria-hidden />
                <span className={cx('min-w-0 flex-1 truncate font-mono text-xs', !shown && 'font-sans text-muted', owned && 'text-muted')} data-testid="image-input-value">{shown || 'Pick a picture'}</span>
                {owned && <Badge className="shrink-0">own</Badge>}
                {text && found.data === null && <Badge tone="amber" className="shrink-0">not in the media library</Badge>}
            </button>
            {text && !disabled && (
                <IconButton label="No picture" icon={<X />} onClick={() => onChange('')} />
            )}
            <ImagePicker open={open} title={title} accept={accept} value={shown} onPick={onChange} onClose={() => setOpen(false)} />
        </div>
    );
};
