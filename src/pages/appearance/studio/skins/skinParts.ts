import { AppWindow, Images, Layers, ListChecks, type LucideIcon, MousePointerClick, PanelsTopLeft, ScrollText, Shapes } from 'lucide-react';

import type { SkinEntry, SkinMap } from '#/api/windows';

/**
 * The skins' components as someone new to them reads them, as nitro-studio's UI theme lists its
 * parts: a plain name, a line on what it is in the hotel, and the group it is listed under -
 * `closeButton` is "Close buttons", the little cross in a window's corner. A component not here is
 * listed under Other by its own name, in words.
 */

interface PartGroup {
    id: string;
    name: string;
    icon: LucideIcon;
    /** Its badge's colour (none of them the accent's blue, which is for what can be pressed). */
    tone: string;
}

const PART_GROUPS: PartGroup[] = [
    { id: 'windows', name: 'Windows', icon: AppWindow, tone: 'bg-violet-500' },
    { id: 'buttons', name: 'Buttons', icon: MousePointerClick, tone: 'bg-fuchsia-500' },
    { id: 'boxes', name: 'Boxes & bubbles', icon: Layers, tone: 'bg-amber-500' },
    { id: 'inputs', name: 'Choices & menus', icon: ListChecks, tone: 'bg-emerald-600' },
    { id: 'tabs', name: 'Tabs', icon: PanelsTopLeft, tone: 'bg-pink-500' },
    { id: 'scrolling', name: 'Scrolling', icon: ScrollText, tone: 'bg-slate-500' },
    { id: 'icons', name: 'Icons', icon: Images, tone: 'bg-orange-500' },
];

const OTHER: PartGroup = { id: 'other', name: 'Other', icon: Shapes, tone: 'bg-zinc-500' };

const PARTS: Record<string, { name: string; about: string; group: string }> = {
    frame: { name: 'Windows', about: 'The whole window: its edges, its title bar and its background.', group: 'windows' },
    header: { name: 'Window title bars', about: 'The strip across the top of a window, with its title.', group: 'windows' },
    contentArea: { name: 'Window insides', about: 'The area inside a window where its contents sit.', group: 'windows' },
    scaler: { name: 'Resize handles', about: 'The corner dragged to make a window bigger or smaller.', group: 'windows' },
    framePointerDown: { name: 'Window arrows', about: 'The little arrow under a window that points at something.', group: 'windows' },
    button: { name: 'Buttons', about: 'The everyday button with words on it.', group: 'buttons' },
    buttonThick: { name: 'Big buttons', about: 'The taller button for the main thing to do, like OK.', group: 'buttons' },
    containerButton: { name: 'Picture buttons', about: 'A button that holds a picture or anything else inside it.', group: 'buttons' },
    iconButton: { name: 'Icon buttons', about: 'A small button showing only an icon.', group: 'buttons' },
    closeButton: { name: 'Close buttons', about: 'The little cross in a window\'s corner.', group: 'buttons' },
    buttonGroupLeft: { name: 'Button rows - left end', about: 'The first button of a row of joined buttons.', group: 'buttons' },
    buttonGroupCenter: { name: 'Button rows - middle', about: 'A button in the middle of a row of joined buttons.', group: 'buttons' },
    buttonGroupRight: { name: 'Button rows - right end', about: 'The last button of a row of joined buttons.', group: 'buttons' },
    border: { name: 'Borders & panels', about: 'A framed box that groups things inside a window.', group: 'boxes' },
    region: { name: 'Plain areas', about: 'An area that can be clicked or coloured in.', group: 'boxes' },
    bubble: { name: 'Speech bubbles', about: 'The bubble that pops up next to something to explain it.', group: 'boxes' },
    bubblePointerUp: { name: 'Bubble arrows - up', about: 'The tip of a bubble, pointing up.', group: 'boxes' },
    bubblePointerDown: { name: 'Bubble arrows - down', about: 'The tip of a bubble, pointing down.', group: 'boxes' },
    bubblePointerLeft: { name: 'Bubble arrows - left', about: 'The tip of a bubble, pointing left.', group: 'boxes' },
    bubblePointerRight: { name: 'Bubble arrows - right', about: 'The tip of a bubble, pointing right.', group: 'boxes' },
    tooltip: { name: 'Tooltips', about: 'The little label shown while something is pointed at.', group: 'boxes' },
    checkBox: { name: 'Tick boxes', about: 'A box players tick on and off.', group: 'inputs' },
    radioButton: { name: 'Option dots', about: 'Round buttons where players pick one of a few options.', group: 'inputs' },
    droplist: { name: 'Drop-down lists', about: 'A box that opens a list to pick from.', group: 'inputs' },
    droplistItem: { name: 'Drop-down rows', about: 'One row in an open drop-down list.', group: 'inputs' },
    dropmenu: { name: 'Menus', about: 'A menu that opens when clicked.', group: 'inputs' },
    dropmenuItem: { name: 'Menu rows', about: 'One row in an open menu.', group: 'inputs' },
    tabButton: { name: 'Tabs', about: 'The tabs along the top of a window that switch pages.', group: 'tabs' },
    tabContext: { name: 'Tab bars', about: 'The strip the tabs sit on.', group: 'tabs' },
    tabContent: { name: 'Tab pages', about: 'The page under the tabs.', group: 'tabs' },
    scrollbarSliderTrackVertical: { name: 'Scrollbar tracks - up and down', about: 'The groove an up-and-down scrollbar runs in.', group: 'scrolling' },
    scrollbarSliderTrackHorizontal: { name: 'Scrollbar tracks - sideways', about: 'The groove a sideways scrollbar runs in.', group: 'scrolling' },
    scrollbarSliderBarVertical: { name: 'Scrollbar handles - up and down', about: 'The handle dragged to scroll up and down.', group: 'scrolling' },
    scrollbarSliderBarHorizontal: { name: 'Scrollbar handles - sideways', about: 'The handle dragged to scroll sideways.', group: 'scrolling' },
    scrollbarSliderButtonUp: { name: 'Scroll arrows - up', about: 'The arrow button at the top of a scrollbar.', group: 'scrolling' },
    scrollbarSliderButtonDown: { name: 'Scroll arrows - down', about: 'The arrow button at the bottom of a scrollbar.', group: 'scrolling' },
    scrollbarSliderButtonLeft: { name: 'Scroll arrows - left', about: 'The arrow button at the left of a scrollbar.', group: 'scrolling' },
    scrollbarSliderButtonRight: { name: 'Scroll arrows - right', about: 'The arrow button at the right of a scrollbar.', group: 'scrolling' },
    scrollableItemListVertical: { name: 'Scrolling lists', about: 'A list that scrolls when it has too much to show.', group: 'scrolling' },
    scrollableItemGridVertical: { name: 'Scrolling grids', about: 'A grid of items that scrolls, like an inventory.', group: 'scrolling' },
    icon: { name: 'Icons', about: 'The small pictures windows show: arrows, ticks, stars and the rest.', group: 'icons' },
};

/** `scrollbarSliderBarVertical` as words: `Scrollbar slider bar vertical`. */
const words = (key: string) => {
    const spaced = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

/** A component's plain name. */
export const partName = (key: string) => PARTS[key]?.name ?? words(key);

/** What a component is in the hotel, in a line. */
export const partAbout = (key: string) => PARTS[key]?.about ?? `The ${words(key).toLowerCase()} the client draws.`;

/** The group a component is listed under. */
export const partGroup = (key: string): PartGroup => PART_GROUPS.find(group => group.id === PARTS[key]?.group) ?? OTHER;

/** The components by group, in the groups' order, each group's parts in the order they are listed above. */
export const groupParts = (keys: readonly string[]): { group: PartGroup; keys: string[] }[] => {
    const order = Object.keys(PARTS);
    const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);

    return [ ...PART_GROUPS, OTHER ]
        .map(group => ({ group, keys: keys.filter(key => partGroup(key).id === group.id).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)) }))
        .filter(entry => entry.keys.length > 0);
};

/** The skin view that shows every picture of the theme sheet, not one part's skins. */
export const ALL_PICTURES = 'pictures';

/** What the studio shows of the skins for a `?skin=` value: every picture, a part's styles (`frame`), or one style (`frame:3`). */
export const skinView = (value: string | null) => (!value ? null : value === ALL_PICTURES ? { pictures: true as const } : value.includes(':') ? { part: value.slice(0, value.indexOf(':')), style: value } : { part: value, style: null });

/** How many of a skin's sprites the theme replaced. */
export const replacedIn = (skin: SkinEntry, replaced: Readonly<Record<string, string>>) => skin.sprites.filter(sprite => replaced[sprite.overlay]).length;

/** A part's styles in number order (`frame:2` before `frame:10`). */
export const stylesOf = (skins: readonly [ string, SkinEntry ][]) => [ ...skins ].sort(([ , a ], [ , b ]) => Number(a.style) - Number(b.style) || a.style.localeCompare(b.style));

/** What a sprite is drawn on in its own box: a checkerboard, its see-through parts shown. */
export const CHECKER = 'bg-[conic-gradient(var(--color-subtle)_25%,var(--color-surface)_0_50%,var(--color-subtle)_0_75%,var(--color-surface)_0)] bg-[length:12px_12px]';

/** Each sprite's skin entry, by the sprite's name: what Every picture replaces through (its overlay key). */
export const spriteEntries = (skins: SkinMap | undefined) => {
    const found = new Map<string, { sprite: SkinEntry['sprites'][number]; skins: string[] }>();

    for (const [ id, skin ] of Object.entries(skins?.skins ?? {})) {
        for (const sprite of skin.sprites) {
            const known = found.get(sprite.sprite);

            if (known) known.skins.push(id);
            else found.set(sprite.sprite, { sprite: { ...sprite, rect: undefined }, skins: [ id ] });
        }
    }

    return found;
};

/** A look of a skin: a state (`default`, `hovering`...), an icon of a set, or the one way it is drawn. */
export interface SkinLook {
    id: string;
    label: string;
}

const STATE_ORDER = [ 'default', 'hovering', 'pressed', 'selected', 'disabled' ];

/** The looks a skin has: its states, else each icon of a set, else the one it is drawn as. */
export const looksOf = (skin: SkinEntry): SkinLook[] => {
    const states = [ ...new Set(skin.sprites.map(sprite => /^states\.([^.]+)/.exec(sprite.part)?.[1]).filter((state): state is string => !!state)) ];

    if (states.length) return states.sort((a, b) => (STATE_ORDER.indexOf(a) + 1 || 99) - (STATE_ORDER.indexOf(b) + 1 || 99)).map(state => ({ id: state, label: state }));

    const icons = skin.sprites.filter(sprite => /^icons\.\d+$/.test(sprite.part));

    if (icons.length) return icons.map((sprite, at) => ({ id: sprite.part, label: `icon ${at + 1}` }));

    return [ { id: 'default', label: 'as drawn' } ];
};
