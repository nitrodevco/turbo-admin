import { RotateCcw } from 'lucide-react';
import { useState } from 'react';

import type { PluginFont, PluginStyle } from '#/api/noCode';
import { useSkinMap } from '#/api/windows';
import { CLIENTS_OWN, GROUP_HINTS, isSkinArt, pickerValue, resetTo, SHIPPED_FONTS, skinOfOverlay, skinsLink } from '#/appearance/styleValues';
import { ImageInput } from '#/components/ImageInput';
import { Badge, COLOUR_FIELD_CLASS, EmptyState, IconButton, Input, Select, TextLink } from '#/components/ui';

import { useStudio } from './studio';

/** `x,y` as two numbers, or none. */
const positionOf = (value: string) => {
    const match = /^(-?\d+)\s*,\s*(-?\d+)$/.exec(value.trim());

    return match ? { x: match[1]!, y: match[2]! } : { x: '', y: '' };
};

/** One style property as a control of its kind: a colour swatch, a number, a place, a font, an image or a text. */
const StyleControl = ({ style, fonts, onFocus }: { style: PluginStyle; fonts: readonly PluginFont[]; onFocus: () => void }) => {
    const studio = useStudio();
    const value = studio.style(style.name) ?? '';
    const saved = style.value ?? '';
    const set = (next: string) => studio.setStyle(style.name, next === saved ? undefined : next, `style:${style.name}`);
    const disabled = !studio.canManage;
    const label = style.label ?? style.name;
    const unsaved = studio.style(style.name) !== (style.value ?? null);
    const position = positionOf(value);

    return (
        <li className="flex flex-col gap-1.5 px-3 py-2" onFocusCapture={onFocus}>
            <span className="flex items-center gap-2 text-ui font-medium">
                {label}
                {unsaved ? <Badge tone="amber">unsaved</Badge> : style.changed && <Badge>changed</Badge>}
                {(style.changed || unsaved) && studio.canManage && (
                    <IconButton
                        label={`Back to ${resetTo(style)}`}
                        icon={<RotateCcw />}
                        small
                        className="ml-auto"
                        onClick={() => studio.setStyle(style.name, style.changed ? null : undefined, `style:${style.name}`)}
                    />
                )}
            </span>
            {style.hint && <span className="text-xs text-muted">{style.hint}</span>}
            <span className="flex flex-wrap items-center gap-2">
                {style.type === 'color' && (
                    <>
                        <span className="relative flex">
                            <input type="color" aria-label={`${label} colour`} value={pickerValue(value)} disabled={disabled} onChange={event => set(event.target.value)} className={COLOUR_FIELD_CLASS} />
                            {/* No colour set is not black: the swatch is struck through until one is picked. */}
                            {!value && <span aria-hidden className="pointer-events-none absolute inset-1 rounded-md bg-surface bg-[linear-gradient(to_top_right,transparent_calc(50%-1px),var(--color-line-strong)_calc(50%-1px),var(--color-line-strong)_calc(50%+1px),transparent_calc(50%+1px))]" />}
                        </span>
                        <Input aria-label={label} value={value} placeholder={CLIENTS_OWN} disabled={disabled} onChange={event => set(event.target.value)} className="w-28 font-mono" />
                    </>
                )}
                {style.type === 'number' && <Input type="number" aria-label={label} value={value} min={style.min ?? undefined} max={style.max ?? undefined} disabled={disabled} onChange={event => set(event.target.value)} className="w-28" />}
                {style.type === 'position' && (
                    <>
                        {/* Each named beside it: a placeholder is gone once a number is in, and 120 and 80 alone don't say which is which. */}
                        <label className="flex items-center gap-1.5 font-mono text-xs text-muted">
                            x
                            <Input type="number" aria-label={`${label} x`} value={position.x} disabled={disabled} onChange={event => set(`${event.target.value},${position.y || 0}`)} className="w-20 font-sans" />
                        </label>
                        <label className="flex items-center gap-1.5 font-mono text-xs text-muted">
                            y
                            <Input type="number" aria-label={`${label} y`} value={position.y} disabled={disabled} onChange={event => set(`${position.x || 0},${event.target.value}`)} className="w-20 font-sans" />
                        </label>
                        {!value && <span className="text-xs text-muted">{CLIENTS_OWN}</span>}
                    </>
                )}
                {style.type === 'font' && (
                    <Select aria-label={label} value={value} disabled={disabled} className="w-auto" style={{ fontFamily: value || undefined }} onChange={event => set(event.target.value)}>
                        <option value="">{CLIENTS_OWN}</option>
                        <optgroup label="The client's">{SHIPPED_FONTS.map(face => <option key={face} value={face}>{face}</option>)}</optgroup>
                        {fonts.length > 0 && <optgroup label="Uploaded">{fonts.map(font => <option key={font.path} value={font.family}>{font.family}</option>)}</optgroup>}
                    </Select>
                )}
                {style.type === 'text' && <Input aria-label={label} value={value} placeholder={CLIENTS_OWN} disabled={disabled} onChange={event => set(event.target.value)} className="w-full" />}
                {style.type === 'image' && (
                    <ImageInput
                        value={value}
                        onChange={next => studio.setStyle(style.name, next === saved ? undefined : (next || null))}
                        accept={{ shapes: [ 'plugin' ], plugin: studio.theme, usedIn: 'theme.style' }}
                        title={label}
                        resolve={path => (/^(\/|https?:)/.test(path) ? path : null)}
                        disabled={disabled}
                        className="w-full"
                    />
                )}
            </span>
        </li>
    );
};

/**
 * The theme's style properties as controls, by area (colours, art, fonts, places, the loading
 * screen): each change unsaved until the studio's Save, drawn in the preview at once, and the window
 * it restyles shown when its control is used. A property standing in for a skin's art (the window
 * frames', the purse's) is not changed here: it links to its skin under Skins.
 */
export const ThemeSettings = ({ fonts, onWindow }: { fonts: readonly PluginFont[]; onWindow: (style: PluginStyle) => void }) => {
    const studio = useStudio();
    const skins = useSkinMap().data;
    const [ search, setSearch ] = useState('');
    const words = search.trim().toLowerCase();
    const all = [ ...Map.groupBy(studio.styles, style => style.group ?? 'Styles') ];
    // A setting is found by what staff read of it, or by its name in theme.json; a whole area by its heading.
    const groups = all
        .map(([ name, styles ]) => [ name, name.toLowerCase().includes(words) ? styles : styles.filter(style => [ style.label, style.name, style.hint ].some(text => text?.toLowerCase().includes(words))) ] as const)
        .filter(([ , styles ]) => styles.length > 0);
    // What stands changed in an area, saved or not: said beside its heading, so the changed ones are found without reading every control.
    const changedIn = (styles: readonly PluginStyle[]) => styles.filter(style => style.changed || studio.style(style.name) !== (style.value ?? null)).length;

    if (!all.length) return <EmptyState>This theme names no style properties: one that extends Habbo&apos;s own has them.</EmptyState>;

    return (
        <div className="flex flex-col">
            <div className="sticky top-0 z-20 border-b border-line bg-surface p-2">
                <input
                    type="search"
                    value={search}
                    aria-label="Find a setting"
                    placeholder="Find a setting"
                    onChange={event => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') setSearch('');
                    }}
                    className="h-7 w-full rounded-md bg-subtle px-2 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                />
            </div>
            {!groups.length && <EmptyState>No setting is called that.</EmptyState>}
            {groups.map(([ name, styles ]) => (
                <section key={name} aria-label={name} className="border-b border-line">
                    <h3 className="sticky top-[2.8125rem] z-10 flex items-baseline justify-between gap-2 bg-surface px-3 pt-2 text-xs font-semibold">
                        {name}
                        {changedIn(styles) > 0 && <span className="font-normal text-muted">{`${changedIn(styles)} changed`}</span>}
                    </h3>
                    {GROUP_HINTS[name] && <p className="bg-surface px-3 pb-1 text-xs text-muted">{GROUP_HINTS[name]}</p>}
                    <ul className="divide-y divide-line">
                        {styles.filter(style => !isSkinArt(style)).map(style => <StyleControl key={style.name} style={style} fonts={fonts} onFocus={() => onWindow(style)} />)}
                    </ul>
                    {styles.some(isSkinArt) && (
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 pt-1 pb-2.5 text-xs text-muted" data-testid="skin-art-links">
                            <span>Changed under Skins:</span>
                            {styles.filter(isSkinArt).map(style => (
                                <TextLink key={style.name} inline to={skinsLink(skinOfOverlay(skins, style.overlay!))}>{style.label ?? style.name}</TextLink>
                            ))}
                        </p>
                    )}
                </section>
            ))}
        </div>
    );
};
