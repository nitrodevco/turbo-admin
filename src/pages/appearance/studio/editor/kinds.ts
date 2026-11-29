/**
 * What kind of element a window type is, for the colour the studio marks it in (its layer, its badge
 * in the inspector): the palette of nitro-studio's template editor, so the two editors read alike.
 */
type Kind = 'container' | 'text' | 'bitmap' | 'button' | 'chrome' | 'list' | 'input' | 'slot' | 'other';

const COLOURS: Record<Kind, string> = {
    container: '#8b93a7',
    text: '#3b82f6',
    bitmap: '#10b981',
    button: '#a855f7',
    chrome: '#f59e0b',
    list: '#14b8a6',
    input: '#ec4899',
    slot: '#ef4444',
    other: '#94a3b8',
};

const KINDS: [ Kind, RegExp ][] = [
    [ 'text', /^(text|label|formatted_text|html|link)$/ ],
    [ 'bitmap', /bitmap|image/ ],
    [ 'button', /button|checkbox|dropmenu|droplist/ ],
    [ 'chrome', /^(frame|border|header|bubble|tab_context|tab_content|scaler)$|scrollbar|pointer/ ],
    [ 'list', /itemlist|itemgrid|selector_list|boxsizer/ ],
    [ 'input', /^(input|password)$/ ],
    [ 'slot', /^(widget|icon|display_object_wrapper)$/ ],
    [ 'container', /^(container|region|background|selector|tab_selector|gradient|shape)$/ ],
];

const kindOf = (tag: string): Kind => KINDS.find(([ , types ]) => types.test(tag))?.[0] ?? 'other';

/** The colour an element of `tag` is marked in. */
export const kindColour = (tag: string) => COLOURS[kindOf(tag)];
