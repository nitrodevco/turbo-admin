import { RotateCcw, Upload } from 'lucide-react';

import type { SkinSprite } from '#/api/windows';
import { Button, FileButton } from '#/components/ui';

import { IMAGE_TYPES, type Replacing, type useSpriteReplace } from './replacing';

/** A sprite's replace and give-back buttons, with the image style that holds it when one does. */
export const SpriteReplacement = ({ sprite, replacing, actions }: { sprite: SkinSprite; replacing: Replacing; actions: ReturnType<typeof useSpriteReplace> }) => {
    const styled = replacing.styles.get(sprite.overlay);
    const replaced = !!replacing.replaced[sprite.overlay];
    const busy = actions.busy === sprite.overlay;

    if (!replacing.canManage) return null;

    return (
        <span className="flex flex-wrap items-center gap-1.5">
            <FileButton small accept={IMAGE_TYPES} icon={<Upload />} busy={busy} title={`A replacement for ${sprite.sprite}: PNG, GIF, JPEG or WebP, at most 2 MB`} onFile={file => void actions.replace(sprite, file)}>
                {busy ? 'Working…' : replaced ? 'Replace again' : 'Replace'}
            </FileButton>
            {replaced && <Button small variant="ghost" icon={<RotateCcw />} disabled={busy} onClick={() => void actions.giveBack(sprite)}>Habbo&apos;s again</Button>}
            {styled && <span className="text-2xs text-muted">{`through the style ${styled.label ?? styled.name}`}</span>}
        </span>
    );
};
