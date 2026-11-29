/** An element the editor names: the template drawing it and its key there (`''` for the template's window). */
export interface Picked {
    template: string;
    key: string;
}

/** Whether two picks name the same element (none is never the same). */
export const samePick = (a: Picked | null | undefined, b: Picked | null | undefined) => !!a && !!b && (a.template === b.template) && (a.key === b.key);
