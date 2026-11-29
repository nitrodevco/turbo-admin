import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, ChevronRight, Type, X } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { type PluginStyle, usePluginFonts } from '#/api/noCode';
import { useTemplateIndex, windowOf } from '#/api/windows';
import { skinsLink } from '#/appearance/styleValues';
import { ImageInput } from '#/components/ImageInput';
import { IconButton, Labeled, Select } from '#/components/ui';
import { cx } from '#/lib/cx';
import { ALIGN_H, ALIGN_V, colourValue, SCALES, setOf, skinComponentOf, withEntry, withSet } from '#/preview/patchOps';
import { ColourField, keyedElements, PairParam, StylePicker, VarField } from '#/preview/VisualEditor';
import { FLASH_FONT_FACES } from '#/vendor/flash-text/flashFontFaces';

import { kindColour } from './editor/kinds';
import type { WindowEditor } from './editor/useWindowEditor';
import { NumField, Section, Toggle } from './inspector/fields';
import { ancestorsOf, bindOf, elementOf, isPicture, isText, partName, textKeysOf, withBind } from './inspector/model';
import { TextFields } from './inspector/TextFields';
import { type StudioSelection, useStudio } from './studio';
import { studioWindows, windowsOfPart } from './windows';

/**
 * Every element a patch reaches in the window and in the parts drawn inside it, to pick one the
 * window hides or one too small to click.
 */
const ElementPicker = () => {
    const studio = useStudio();
    const { data: index } = useTemplateIndex();
    const windows = useMemo(() => (index ? studioWindows(index) : []), [ index ]);
    const window = studio.window;

    if (!index || !window) return null;

    const templates = [ window, ...(windows.find(each => each.id === window)?.parts ?? []) ];
    // An option is a template and an element key, by a bar (neither holds one).
    const value = studio.selection?.key === undefined || studio.selection.key === null ? '' : `${studio.selection.template}|${studio.selection.key}`;

    return (
        <Select
            aria-label="Element"
            title="Every element a patch reaches: one the window hides, or one too small to click"
            small
            value={value}
            className="w-full"
            onChange={(event) => {
                const [ template, key ] = event.target.value.split('|');
                const element = keyedElements(windowOf(index, template!)?.elements ?? []).find(entry => entry.element.key === key)?.element;

                if (template && element) studio.select({ window, template, key: key!, tag: element.tag, name: element.name ?? null });
            }}
        >
            <option value="" disabled>Pick an element</option>
            {templates.map(template => (
                <optgroup key={template} label={template === window ? 'The window' : `Drawn inside: ${template.split('/').pop()}`}>
                    {keyedElements(windowOf(index, template)?.elements ?? []).map(({ element, depth }) => (
                        <option key={element.key} value={`${template}|${element.key}`}>
                            {`${'  '.repeat(depth)}${element.key === '' ? 'the window' : element.key} (${element.tag}${element.hidden ? ', hidden' : ''})`}
                        </option>
                    ))}
                </optgroup>
            ))}
        </Select>
    );
};

/** The way down to the element: the press's own, else its keyed ancestors in the template drawing it. */
const pathOf = (selection: StudioSelection, index: ReturnType<typeof useTemplateIndex>['data']) => {
    if (selection.path?.length) return selection.path;

    const { template, key } = selection;
    const found = index ? windowOf(index, template) : undefined;

    if (!found || (key === null)) return [ { template, key, tag: selection.tag, name: selection.name } ];

    return ancestorsOf(found.elements, key).map(element => ({ template, key: element.key ?? null, tag: element.tag, name: element.name ?? null }));
};

/** The face a text is drawn in: the client's own, or a font uploaded into the theme; with `style`, of every text in that style property's text style. */
const FontField = ({ theme, style, value, disabled, onChange }: { theme: string; style?: PluginStyle; value: string | undefined; disabled: boolean; onChange: (face: string | undefined) => void }) => {
    const { data } = usePluginFonts(theme);
    const client = [ ...new Set(FLASH_FONT_FACES.map(face => face.family)) ];
    const uploaded = (data?.fonts ?? []).map(font => font.family).filter(family => !client.includes(family));

    return (
        <Labeled label="Font" hint={style ? `${style.label ?? style.name}: every text drawn in this style, in each window.` : 'This text only. Upload a font on Images > Fonts to pick it here.'}>
            <span className="flex items-center gap-2">
                <Type className="size-4 text-muted" />
                <Select aria-label="Font" small value={value ?? ''} disabled={disabled} onChange={event => onChange(event.target.value || undefined)} className="flex-1">
                    <option value="">Its own</option>
                    <optgroup label="The client's">
                        {client.map(family => <option key={family} value={family}>{family}</option>)}
                    </optgroup>
                    {uploaded.length > 0 && (
                        <optgroup label="This theme's">
                            {uploaded.map(family => <option key={family} value={family}>{family}</option>)}
                        </optgroup>
                    )}
                </Select>
            </span>
        </Labeled>
    );
};

/** Lines up the picked elements (two or more) by an edge or their centres, or spreads three or more evenly: nitro-studio's row of them. */
const AlignBar = ({ editor, disabled }: { editor: WindowEditor; disabled: boolean }) => {
    const count = editor.selected.filter(each => each.key !== '').length;
    const buttons: [ string, ReactNode, () => void, number ][] = [
        [ 'Align left edges', <AlignStartVertical key="l" />, () => editor.align('left'), 2 ],
        [ 'Align centres across', <AlignCenterVertical key="c" />, () => editor.align('centerH'), 2 ],
        [ 'Align right edges', <AlignEndVertical key="r" />, () => editor.align('right'), 2 ],
        [ 'Align top edges', <AlignStartHorizontal key="t" />, () => editor.align('top'), 2 ],
        [ 'Align centres down', <AlignCenterHorizontal key="m" />, () => editor.align('centerV'), 2 ],
        [ 'Align bottom edges', <AlignEndHorizontal key="b" />, () => editor.align('bottom'), 2 ],
        [ 'Spread evenly across', <AlignHorizontalDistributeCenter key="h" />, () => editor.distribute('h'), 3 ],
        [ 'Spread evenly down', <AlignVerticalDistributeCenter key="v" />, () => editor.distribute('v'), 3 ],
    ];

    return (
        <div role="toolbar" aria-label="Arrange" className="flex items-center justify-between rounded-md bg-subtle p-0.5" title={count < 2 ? 'Pick two or more (shift-click) to line them up' : undefined}>
            {buttons.map(([ label, icon, onClick, least ]) => (
                <button
                    key={label}
                    type="button"
                    title={label}
                    aria-label={label}
                    disabled={disabled || count < least}
                    onClick={onClick}
                    className="grid h-6 flex-1 place-items-center rounded text-muted transition-colors hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3.5"
                >
                    {icon}
                </button>
            ))}
        </div>
    );
};

/**
 * The picked element, edited where it is drawn, as nitro-studio's inspector has it: its kind and name
 * at the top with the way down to it (window > part > element, a part named as players know it and
 * how many windows share it; a step pressed edits that one), then its sections - its place and size,
 * its look (colour, the skin it is drawn in - whose art is Windows & skins' - its picture), what it
 * says (its texts and font), its variables and how it follows a resize. Each change is unsaved until
 * the studio's Save, and drawn in the preview at once. With nothing picked, the window itself.
 */
export const Inspector = ({ editor }: { editor: WindowEditor }) => {
    const studio = useStudio();
    const { data: index } = useTemplateIndex();
    const windows = useMemo(() => (index ? studioWindows(index) : []), [ index ]);
    const selection = studio.selection;
    const path = useMemo(() => (selection ? pathOf(selection, index) : []), [ selection, index ]);
    // A step of the way pressed edits that element, until something else is picked.
    const [ pressed, setPressed ] = useState<{ of: StudioSelection | null; at: number } | null>(null);
    const focus = (pressed && (pressed.of === selection)) ? pressed.at : null;

    if (!studio.window) return <p className="p-6 text-center text-[12px] text-muted">Pick a window on the left, then click anything in it.</p>;

    const nameOf = (template: string) => windows.find(window => window.id === template)?.name ?? index?.parts?.[template]?.name ?? partName(template);
    const step = (focus !== null) ? path[focus] : undefined;
    const picked = !step || (focus === path.length - 1);
    // A patch names the element in the template drawing it: a part's own, for an element of a part.
    const template = step?.template ?? selection?.template ?? studio.window;
    const key = step ? step.key : (selection ? selection.key : '');
    const tag = step?.tag ?? selection?.tag ?? windowOf(index ?? { version: 1, templates: {}, frames: {} }, template)?.elements[0]?.tag ?? 'frame';
    const part = template !== studio.window ? template : null;
    const sharedBy = part ? windowsOfPart(windows, part).length : 0;
    const indexed = key === null ? undefined : elementOf(index, template, key);
    const ops = studio.ops(template);
    const values = key === null ? {} : setOf(ops, key);
    const drawn = picked ? selection?.element : undefined;
    const caption = picked ? selection?.caption : undefined;
    const disabled = !studio.canManage;
    const name = key === '' ? nameOf(template) : (step?.name ?? (picked ? selection?.name : null) ?? key ?? tag);

    const setOps = (next: unknown[], what: string) => studio.changeOps(template, next, `${template}:${key}:${what}`);
    const set = (property: string, value: unknown, group = property) => {
        if (key !== null) setOps(withSet(ops, key, property, value), group);
    };

    const own = indexed ? { x: indexed.rect[0], y: indexed.rect[1], width: indexed.rect[2], height: indexed.rect[3] } : drawn;
    const ownHidden = !!indexed?.hidden;
    const hidden = typeof values.hidden === 'boolean' ? values.hidden : ownHidden;
    const ownStyle = indexed?.style ?? (picked ? selection?.style ?? undefined : undefined);
    const style = typeof values.style === 'string' ? values.style : (typeof values.style === 'number' ? String(values.style) : ownStyle);
    const setVars = (values.vars ?? {}) as Record<string, unknown>;
    const setParams = (values.params ?? {}) as Record<string, unknown>;
    const drawnVars = drawn?.vars ?? {};
    const shownVars = Object.keys({ ...drawnVars, ...setVars }).filter(entry => entry !== 'font_face').sort();
    const textKeys = textKeysOf(caption, indexed);
    const picture = key === null ? undefined : bindOf(ops, key).asset;
    // A text style a theme property names (a frame's title, the regular text): its font is the theme's, for every text in it.
    const textStyle = String(setVars.text_style ?? drawnVars.text_style ?? ((tag === 'frame') && (key === '') ? 'u_frame_title' : ''));
    const styleFont = studio.styles.find(entry => (entry.type === 'font') && (entry.variable[0] === 'text.styles.overrides') && (entry.variable[1] === textStyle));
    const texts = isText(tag, caption ?? indexed?.caption);

    return (
        <div aria-label="Inspector">
            <div className="flex flex-col gap-2 border-b border-line p-3">
                <div className="flex items-center gap-2">
                    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-md text-[11px] font-bold text-white uppercase" style={{ background: kindColour(tag) }}>{tag.slice(0, 1)}</span>
                    <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate text-[13px] font-semibold" title={key ?? undefined}>{name}</p>
                        <p className="truncate text-[11px] text-muted">{key === null ? `${tag}, made by the window's code` : `${tag}${part ? ` · in ${nameOf(part)}` : key === '' ? ' · the window' : ''}`}</p>
                    </div>
                    {selection && <IconButton label="Pick nothing (Esc)" icon={<X />} small onClick={() => studio.select(null)} />}
                </div>
                {path.length > 0 && (
                    <nav aria-label="Where it is" className="flex flex-wrap items-center gap-0.5 text-[11px]">
                        <span className="font-medium">{nameOf(studio.window)}</span>
                        {path.map((each, at) => {
                            const startsPart = (each.template !== studio.window) && ((at === 0) || (path[at - 1]!.template !== each.template));
                            const current = (focus ?? path.length - 1) === at;

                            return (
                                <span key={`${each.template}|${each.key ?? at}`} className="flex items-center gap-0.5">
                                    <ChevronRight className="size-3 text-muted" />
                                    {startsPart && <span className="rounded bg-subtle px-1 text-muted" title={each.template}>{nameOf(each.template)}</span>}
                                    <button
                                        type="button"
                                        onClick={() => setPressed({ of: selection, at })}
                                        aria-current={current ? 'true' : undefined}
                                        className={cx('rounded px-1 font-mono hover:bg-subtle', current && 'bg-accent-soft font-medium text-accent')}
                                    >
                                        {each.key === '' ? (startsPart ? 'all of it' : 'the window') : (each.name ?? each.key ?? each.tag)}
                                    </button>
                                </span>
                            );
                        })}
                    </nav>
                )}
                <ElementPicker />
                {part && (
                    <p className="rounded-md bg-subtle px-2 py-1.5 text-[11px]">
                        {`${nameOf(part)} is drawn inside ${nameOf(studio.window)}`}
                        {sharedBy > 1 && <span className="ml-1 rounded bg-warn-soft px-1 font-medium text-warn">{`shared by ${sharedBy} windows`}</span>}
                        <span className="block text-muted">{sharedBy > 1 ? 'A change here shows in each of them: a theme patches a part everywhere it is drawn, not one window\'s copy of it.' : 'A theme patches a part everywhere it is drawn.'}</span>
                    </p>
                )}
                {key === null && <p className="text-[11px] text-muted">No patch reaches it. Pick what is around it.</p>}
            </div>
            {key !== null && (
                <>
                    {key !== '' && (
                        <Section title="Layout">
                            <AlignBar editor={editor} disabled={disabled} />
                            <div className="grid grid-cols-2 gap-1.5">
                                <NumField label="X" title="X: across from its parent's left" value={values.x} own={own?.x} disabled={disabled} onChange={value => set('x', value)} />
                                <NumField label="Y" title="Y: down from its parent's top" value={values.y} own={own?.y} disabled={disabled} onChange={value => set('y', value)} />
                                <NumField label="W" title="Width" value={values.width} own={own?.width} disabled={disabled} onChange={value => set('width', value)} />
                                <NumField label="H" title="Height" value={values.height} own={own?.height} disabled={disabled} onChange={value => set('height', value)} />
                            </div>
                            <Toggle label="Hidden" hint={ownHidden ? 'Hidden until the window\'s code shows it' : undefined} checked={hidden} disabled={disabled} onChange={on => set('hidden', on === ownHidden ? undefined : on)} />
                        </Section>
                    )}
                    <Section title="Look">
                        <ColourField label={key === '' && tag === 'frame' ? 'Window colour' : 'Colour'} value={colourValue(values.color ?? null)} own={colourValue(drawn?.color ?? null)} onChange={argb => set('color', argb)} onReset={() => set('color', undefined, 'color-reset')} />
                        <Labeled label="Skin" group hint={<Link to={skinsLink(style === undefined ? skinComponentOf(tag) : `${skinComponentOf(tag)}:${style}`)} className="text-accent hover:underline">Its art is changed under Windows &amp; skins &gt; Skins</Link>}>
                            <StylePicker tag={tag} value={style} onChange={next => set('style', next === ownStyle ? undefined : next)} />
                        </Labeled>
                        {isPicture(tag) && (
                            <Labeled label="Picture">
                                <ImageInput
                                    value={typeof picture === 'string' ? picture : ''}
                                    disabled={disabled}
                                    onChange={next => setOps(withBind(ops, key, 'asset', next || undefined), 'asset')}
                                    accept={{ shapes: [ 'plugin' ], plugin: studio.theme, usedIn: 'theme.patch' }}
                                    title={`The picture of ${key || 'the window'}`}
                                />
                            </Labeled>
                        )}
                    </Section>
                    {(textKeys.length > 0 || texts || typeof values.caption === 'string') && (
                        <Section title="Text" count={textKeys.length}>
                            <TextFields
                                keys={textKeys}
                                shown={(picked ? selection?.texts : undefined) ?? {}}
                                caption={typeof values.caption === 'string' ? values.caption : undefined}
                                ownCaption={caption ?? indexed?.caption}
                                onCaption={value => set('caption', value)}
                            />
                            {texts && (styleFont
                                ? <FontField theme={studio.theme} style={styleFont} disabled={disabled} value={studio.style(styleFont.name) ?? undefined} onChange={next => studio.setStyle(styleFont.name, next ?? null, `style:${styleFont.name}`)} />
                                : <FontField theme={studio.theme} disabled={disabled} value={typeof setVars.font_face === 'string' ? setVars.font_face : undefined} onChange={next => setOps(withEntry(ops, key, 'vars', 'font_face', next), 'font')} />)}
                        </Section>
                    )}
                    {shownVars.length > 0 && (
                        <Section title="Variables" count={shownVars.length}>
                            {shownVars.map(entry => <VarField key={entry} name={entry} value={setVars[entry]} own={drawnVars[entry]} onChange={value => setOps(withEntry(ops, key, 'vars', entry, value), `vars.${entry}`)} />)}
                        </Section>
                    )}
                    {drawn && (
                        <Section title="Resizing">
                            <PairParam label="Follows its parent's resize" value={setParams.scale} own={drawn.params.scale} options={[ SCALES, SCALES ]} onChange={pair => setOps(withEntry(ops, key, 'params', 'scale', pair), 'params.scale')} />
                            <PairParam label="Keeps this edge when resized" value={setParams.align} own={drawn.params.align} options={[ ALIGN_H, ALIGN_V ]} onChange={pair => setOps(withEntry(ops, key, 'params', 'align', pair), 'params.align')} />
                        </Section>
                    )}
                </>
            )}
        </div>
    );
};
