/** The zooms the studio's menu offers and Ctrl+wheel steps through; "Fit" is the desktop as big as the canvas holds. */
export const ZOOM_STEPS = [ 0.25, 0.5, 0.75, 1, 1.5, 2 ];

/** The step after `zoom` in (1) or out (-1), or none past the last. */
export const zoomStep = (zoom: number, direction: 1 | -1) => (direction > 0 ? ZOOM_STEPS.find(step => step > zoom + 0.001) : ZOOM_STEPS.findLast(step => step < zoom - 0.001));
