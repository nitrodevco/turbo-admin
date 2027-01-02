import { useState } from 'react';

import { Input, ValueTag } from '#/components/ui';

import { KIND_LABELS } from './clothingKinds';

/** The part types a piece hides on the avatar while worn, as chips. */
export const HiddenLayers = ({ layers, onChange, disabled }: { layers: string[]; onChange: (layers: string[]) => void; disabled: boolean }) => {
    const [ text, setText ] = useState('');
    const add = () => {
        const type = text.trim().toLowerCase();

        if (/^[a-z0-9]{1,8}$/.test(type) && !layers.includes(type))
            onChange([ ...layers, type ]);

        setText('');
    };

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {layers.length === 0 && disabled && <span className="text-sm text-muted">None.</span>}
            {layers.map(layer => (
                <ValueTag key={layer} onRemove={disabled ? undefined : () => onChange(layers.filter(x => x !== layer))} removeLabel={`Stop hiding ${layer}`}>
                    {layer}
                </ValueTag>
            ))}
            {/* The kinds there are, offered as it is typed; a part type of no kind (hrb) is typed whole. */}
            <datalist id="clothing-part-types">
                {Object.entries(KIND_LABELS).filter(([ type ]) => !layers.includes(type)).map(([ type, label ]) => <option key={type} value={type}>{label}</option>)}
            </datalist>
            {!disabled && (
                <Input
                    value={text}
                    onChange={event => setText(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            add();
                        }
                    }}
                    onBlur={add}
                    placeholder="add a part type"
                    list="clothing-part-types"
                    className="w-44 font-mono"
                    aria-label="Hide a part type"
                />
            )}
        </div>
    );
};
