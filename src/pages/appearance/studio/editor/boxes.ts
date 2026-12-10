import type { DesignBox } from '#/preview/DesignPreview';

import type { BoxedElement } from './EditorOverlay';

/** Whether a box holds a point. */
export const holds = (box: DesignBox, x: number, y: number) => (x >= box.x) && (x <= box.x + box.width) && (y >= box.y) && (y <= box.y + box.height);

/** Every element drawn under a point, the innermost (the smallest box holding it) first, out to the window. */
export const elementsAt = (elements: readonly BoxedElement[], x: number, y: number) => elements
    .flatMap((element) => {
        const areas = element.rects.filter(box => holds(box, x, y)).map(box => box.width * box.height);

        return areas.length ? [ { element, area: Math.min(...areas) } ] : [];
    })
    .sort((a, b) => a.area - b.area)
    .map(each => each.element);
