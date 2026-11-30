import { useMemo, useState } from 'react';

import { type PluginStyle, uploadPluginImage, useHotelOverlays, useOverlayChange, usePluginImages, usePluginStyles, useStyleChange } from '#/api/noCode';
import { usePlugins } from '#/api/plugins';
import type { SkinSprite } from '#/api/windows';
import { useWorkingOn } from '#/appearance/workingOn';
import { useSaved } from '#/components/SaveFeedback';
import { toastError } from '#/components/toast';

export const IMAGE_TYPES = 'image/png,image/gif,image/jpeg,image/webp';

/** Where a sprite's replacement goes, and what is replaced already. */
export interface Replacing {
    /** The plugin the image is uploaded into (`wwwroot/src/styles/`): the theme worked on, the hotel's own by default. */
    target: string;
    /** The hotel's `asset.overlays` entries: a url per overlay key. */
    overlays: Record<string, string>;
    /** The target's image styles by the overlay they stand in for (the base theme declares the window frames and the purse's). */
    styles: Map<string, PluginStyle>;
    /** Each replaced sprite's image, by its overlay key: an overlay's url, or the image an image style names. */
    replaced: Record<string, string>;
    canManage: boolean;
}

/** What the sprites of the theme worked on are replaced with, and whether staff may replace them; none until it is all read. */
export const useReplacing = () => {
    const { data: plugins } = usePlugins();
    const { key: target } = useWorkingOn();
    const { data: styles } = usePluginStyles(target);
    const { data: images } = usePluginImages(target);
    const { data: overlays, error } = useHotelOverlays();
    const replacing = useMemo<Replacing | undefined>(() => {
        if (!overlays || !plugins) return undefined;

        const imageStyles = (styles?.styles ?? []).filter(style => style.type === 'image' && style.overlay);
        const byOverlay = new Map(imageStyles.map(style => [ style.overlay!, style ]));
        const urlOf = (path: string) => images?.images.find(image => image.path === path)?.url ?? null;
        const styled = Object.fromEntries(imageStyles.flatMap((style) => {
            const url = style.value ? urlOf(style.value) : null;

            return url ? [ [ style.overlay!, url ] ] : [];
        }));

        return { target, overlays, styles: byOverlay, replaced: { ...overlays, ...styled }, canManage: plugins.canManage };
    }, [ target, overlays, plugins, styles, images ]);

    return { replacing, error };
};

/**
 * Replacing sprites: the image goes into the target plugin's images, under the sprite's own name;
 * then the base theme's image style for that sprite takes it (so Theme settings shows it and resets
 * it), or else the hotel's `asset.overlays` entry for the sprite. Giving it back takes either away.
 * `busy` is the overlay key of the sprite being changed.
 */
export const useSpriteReplace = (replacing: Replacing | undefined) => {
    const target = replacing?.target ?? '';
    const overlay = useOverlayChange(target);
    const style = useStyleChange(target, true);
    const saved = useSaved();
    const [ busy, setBusy ] = useState<string | null>(null);

    const replace = async (sprite: SkinSprite, file: File) => {
        if (!replacing) return;

        setBusy(sprite.overlay);

        try {
            const extension = /\.[a-z0-9]+$/i.exec(file.name)?.[0].toLowerCase() ?? '';
            const image = await uploadPluginImage(target, file, `${sprite.overlay.split('/').pop()}${extension}`);
            const styled = replacing.styles.get(sprite.overlay);

            // The style is the target's own (the hotel's value, or the theme's default): it names its own image by its path.
            if (styled) await style.mutateAsync({ name: styled.name, value: image.path });
            else await overlay.mutateAsync({ overlay: sprite.overlay, url: image.url });

            saved(`${sprite.sprite}: replaced by ${image.path} (${target})`);
        } catch (error) {
            toastError(error);
        } finally {
            setBusy(null);
        }
    };

    const giveBack = async (sprite: SkinSprite) => {
        if (!replacing) return;

        setBusy(sprite.overlay);

        try {
            const styled = replacing.styles.get(sprite.overlay);

            if (styled) await style.mutateAsync({ name: styled.name, value: null });
            else await overlay.mutateAsync({ overlay: sprite.overlay, url: null });

            saved(`${sprite.sprite}: Habbo's own again`);
        } catch (error) {
            toastError(error);
        } finally {
            setBusy(null);
        }
    };

    return { replace, giveBack, busy };
};
