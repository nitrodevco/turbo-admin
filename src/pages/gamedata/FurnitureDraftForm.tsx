import { type FurnitureDraft, useLogicTypes } from '#/api/gamedata';
import { Checkbox, Field, Kv, Labeled, Segmented, Switch, WarningNotice } from '#/components/ui';

import { type BundleFile, FLAGS, type FurnitureForm, type Kind } from './furnitureDraft';
import { LogicSelect } from './LogicSelect';
import { FieldGroup } from './parts';

/** The definition a furniture bundle makes, filled in from the bundle's own data, for staff to change. */
export const FurnitureDraftForm = ({ draft, form, onChange }: { draft: FurnitureDraft; form: FurnitureForm; onChange: (form: FurnitureForm) => void }) => {
    const { kind, values, colors } = form;
    const logics = useLogicTypes();
    const file = JSON.parse(draft.file) as BundleFile;

    const set = (key: string, value: string | boolean) => onChange({ ...form, values: { ...values, [key]: value } });
    const text = (key: string) => String(values[key] ?? '');
    const className = text('classname');

    return (
        <>
            <p className="text-xs text-muted">
                Read from the bundle&apos;s own data: its size, height, states and logic. Whether it is a seat, a bed or a surface is not in a bundle: say so below.
            </p>

            {draft.existing.length > 0 && (
                <WarningNotice>
                    {`Already drawn from this bundle: ${draft.existing.map(x => x.className).join(', ')}. A classname a definition has is refused.`}
                </WarningNotice>
            )}

            <FieldGroup title="What the bundle says">
                <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    <Kv label="Logic" mono>{file.logic ?? 'none'}</Kv>
                    <Kv label="Visualization" mono>{file.visualization ?? 'none'}</Kv>
                    <Kv label="Directions">{file.directions.length ? file.directions.map(x => `${x}°`).join(', ') : 'none'}</Kv>
                    <Kv label="Sizes">{file.sizes.join(', ') || 'none'}</Kv>
                    <Kv label="States">{file.states}</Kv>
                    <Kv label="Colours">{draft.colors.length ? `plain and ${draft.colors.length} more` : 'plain only'}</Kv>
                </div>
            </FieldGroup>

            <FieldGroup title="Definition">
                <div className="flex flex-col gap-3">
                    <Segmented label="Kind" value={kind} onChange={value => onChange({ ...form, kind: value as Kind })} options={[ { value: 'floor', label: 'Floor item' }, { value: 'wall', label: 'Wall item' } ]} />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Classname" name="classname" value={text('classname')} onChange={event => set('classname', event.target.value)} hint="Its bundle and icon follow it." />
                        <Field label="Name" name="name" value={text('name')} onChange={event => set('name', event.target.value)} />
                        <Field label="Description" name="description" value={text('description')} onChange={event => set('description', event.target.value)} />
                        <Labeled label="Logic">
                            <LogicSelect value={text('logic')} logics={logics.data} onChange={value => set('logic', value)} />
                        </Labeled>
                        <Field label="States" name="states" type="number" min={0} value={text('states')} onChange={event => set('states', event.target.value)} />
                        {kind === 'floor' && (
                            <>
                                <Field label="Width (tiles)" name="xdim" type="number" min={1} value={text('xdim')} onChange={event => set('xdim', event.target.value)} />
                                <Field label="Length (tiles)" name="ydim" type="number" min={1} value={text('ydim')} onChange={event => set('ydim', event.target.value)} />
                                <Field label="Height" name="height" type="number" min={0} step={0.01} value={text('height')} onChange={event => set('height', event.target.value)} />
                            </>
                        )}
                    </div>
                    {kind === 'floor' && (
                        <div className="grid gap-2 sm:grid-cols-2">
                            {FLAGS.map(x => <Switch key={x.key} label={x.label} checked={values[x.key] === true} onChange={checked => set(x.key, checked)} />)}
                        </div>
                    )}
                </div>
            </FieldGroup>

            {draft.colors.length > 0 && (
                <FieldGroup title="Colours">
                    <div className="flex flex-col gap-2">
                        <p className="text-xs text-muted">Each colour chosen is a definition of its own, named classname*N, with the same fields.</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                            {draft.colors.map(color => (
                                <Checkbox
                                    key={color}
                                    label={<span className="font-mono">{`${className}*${color}`}</span>}
                                    checked={colors.includes(color)}
                                    onChange={checked => onChange({ ...form, colors: checked ? [ ...colors, color ] : colors.filter(x => x !== color) })}
                                />
                            ))}
                        </div>
                    </div>
                </FieldGroup>
            )}
        </>
    );
};
