import { Input, Labeled, Select } from '#/components/ui';

import { NumField, Section, Toggle } from '../inspector/fields';
import { useStudio } from '../studio';
import { valuesOf } from './tree';
import type { WindowEditor } from './useWindowEditor';

type Op = Record<string, unknown>;

const isObject = (value: unknown): value is Op => (typeof value === 'object') && (value !== null) && !Array.isArray(value);

const LIMITS: [ string, string ][] = [ [ 'W', 'Narrowest' ], [ 'W', 'Widest' ], [ 'H', 'Lowest' ], [ 'H', 'Tallest' ] ];

/**
 * The rest of what the engine lets a theme set on the picked element, beside the inspector's look,
 * place and text, each a section folded shut until it is wanted: its fill and opacity, size limits
 * and how it follows a resize (Flash's layout flags), and - on an element the theme added - its name,
 * tags, clipping and the alpha a pixel needs to take the mouse. Each explained; each a draft change,
 * drawn at once.
 */
export const MoreProperties = ({ editor }: { editor: WindowEditor }) => {
    const studio = useStudio();
    const primary = editor.primary;

    if (!primary) return null;

    const { tree, node } = primary;
    const values = valuesOf(tree, studio.ops(tree.template), node);
    // The window itself is the inspector's (its first-open place is not drawn by the preview, so not offered here).
    if (!node.parent) return null;
    const added = node.insertedAt !== undefined;
    const disabled = !studio.canManage;
    const drawn = (studio.selection?.element?.params ?? {}) as Op;
    const params = { ...(isObject(values.params) ? values.params : {}) };
    const param = (name: string) => (name in params ? params[name] : drawn[name]);
    const setParam = (name: string, value: unknown) => editor.setValues({ params: { ...params, [name]: value } }, `params.${name}`);
    const limits = (Array.isArray(values.limits) ? values.limits : [ null, null, null, null ]) as (number | null)[];
    const reflect = (Array.isArray(param('reflectToParent')) ? param('reflectToParent') : [ false, false ]) as [ boolean, boolean ];
    const shortName = node.name?.startsWith(`${tree.owner}:`) ? node.name.slice(tree.owner.length + 1) : node.name;
    const blend = typeof values.blend === 'number' ? values.blend : 1;

    return (
        <div aria-label="More properties">
            <Section title="Fill and opacity" defaultOpen={false}>
                <Toggle label="Fill with its colour" checked={typeof values.background === 'boolean' ? values.background : false} disabled={disabled} onChange={on => editor.setValues({ background: on }, 'background')} />
                <Labeled label={`Opacity ${Math.round(blend * 100)}%`}>
                    <input type="range" aria-label="Opacity" min={0} max={1} step={0.05} disabled={disabled} value={blend} onChange={event => editor.setValues({ blend: Number(event.target.value) }, 'blend')} className="w-full accent-[var(--color-accent-solid)]" />
                </Labeled>
                <Labeled label="Dynamic style" hint="A look Flash works out from what is under it (brightness_and_shadow_under, ...). Empty: its own.">
                    <Input aria-label="Dynamic style" small disabled={disabled} value={typeof values.dynamicStyle === 'string' ? values.dynamicStyle : ''} onChange={event => editor.setValues({ dynamicStyle: event.target.value || undefined }, 'dynamicStyle')} />
                </Labeled>
            </Section>
            <Section title="Size limits" defaultOpen={false}>
                <p className="-mt-1 text-[11px] text-muted">Empty: no limit.</p>
                <div className="grid grid-cols-2 gap-1.5">
                    {LIMITS.map(([ letter, label ], at) => (
                        <NumField
                            key={label}
                            label={letter}
                            title={label}
                            value={limits[at] ?? undefined}
                            own={undefined}
                            disabled={disabled}
                            onChange={(value) => {
                                const next = [ ...limits ];

                                next[at] = value ?? null;
                                editor.setValues({ limits: next.every(each => each === null) ? undefined : next }, 'limits');
                            }}
                        />
                    ))}
                </div>
            </Section>
            <Section title="When the window resizes" defaultOpen={false}>
                <Labeled label="Fits what it holds">
                    <Select aria-label="Fits what it holds" small disabled={disabled} value={String(param('accommodate') ?? '')} onChange={event => setParam('accommodate', event.target.value || undefined)}>
                        <option value="">No: keeps its size</option>
                        <option value="expand">Grows to hold its children</option>
                        <option value="resize">Grows and shrinks to hold them</option>
                    </Select>
                </Labeled>
                <Toggle label="Its own growth across grows its parent" checked={!!reflect[0]} disabled={disabled} onChange={on => setParam('reflectToParent', [ on, !!reflect[1] ])} />
                <Toggle label="Its own growth down grows its parent" checked={!!reflect[1]} disabled={disabled} onChange={on => setParam('reflectToParent', [ !!reflect[0], on ])} />
                <Toggle label="Stays inside its parent" checked={!!param('boundToParent')} disabled={disabled} onChange={on => setParam('boundToParent', on)} />
                <Toggle label="Drawn in its parent's picture" hint="Use parent graphic context: drawn with its parent, not on its own." checked={!!param('parentGraphics')} disabled={disabled} onChange={on => setParam('parentGraphics', on)} />
                <Toggle label="Cuts off what spills out" hint="Force clipping: its children are drawn only inside it." checked={!!param('forceClipping')} disabled={disabled} onChange={on => setParam('forceClipping', on)} />
                <Toggle label="Shows its parent's caption" checked={!!param('inheritCaption')} disabled={disabled} onChange={on => setParam('inheritCaption', on)} />
            </Section>
            <Section title="Name, tags and mouse" defaultOpen={false}>
                {!added && <p className="-mt-1 text-[11px] text-muted">Only on an element the theme added: the window&apos;s code finds its own elements by name and tag, so a theme leaves those.</p>}
                <Labeled label="Name">
                    <Input aria-label="Name" small disabled={disabled || !added} value={shortName ?? ''} onChange={event => event.target.value && editor.setValues({ name: event.target.value }, 'name')} />
                </Labeled>
                <Labeled label="Tags" hint="Space between them.">
                    <Input aria-label="Tags" small disabled={disabled || !added} value={node.tags.join(' ')} onChange={event => editor.setValues({ tags: event.target.value.split(/\s+/).filter(Boolean) }, 'tags')} />
                </Labeled>
                <Toggle label="Clips its children" checked={typeof values.clipping === 'boolean' ? values.clipping : true} disabled={disabled || !added} onChange={on => editor.setValues({ clipping: on }, 'clipping')} />
                <Labeled group label="Mouse threshold" hint="The alpha a pixel needs to take a click, 0-255.">
                    <NumField label="α" title="Mouse threshold" value={values.mouseThreshold} own={10} disabled={disabled || !added} onChange={value => editor.setValues({ mouseThreshold: value }, 'threshold')} />
                </Labeled>
            </Section>
        </div>
    );
};
