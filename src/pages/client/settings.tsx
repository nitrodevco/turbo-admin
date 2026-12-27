import { useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { useSaveSetting } from '#/api/settings';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, Input, Labeled, Switch } from '#/components/ui';

/** Saves one of the hotel's settings and has the client's page read again, which shows it. */
const useSaveHere = () => {
    const queryClient = useQueryClient();
    const save = useSaveSetting();

    return {
        isPending: save.isPending,
        save: (path: string, value: unknown, then?: () => void) => save.mutate({ path, value: JSON.stringify(value) }, {
            onSuccess: () => {
                then?.();
                void queryClient.invalidateQueries({ queryKey: [ 'client' ] });
            },
            onError: toastError,
        }),
    };
};

/** A setting that is on or off, saved as it is switched. */
export const SettingSwitch = ({ label, hint, path, checked, disabled }: { label: string; hint: string; path: string; checked: boolean; disabled: boolean }) => {
    const { save, isPending } = useSaveHere();

    return <Switch label={label} hint={hint} checked={checked} disabled={disabled || isPending} onChange={next => save(path, next)} />;
};

/** A secret setting: whether it is set, and a field for a new value. What it is now is never shown. */
export const SecretSetting = ({ label, hint, path, set, placeholder, disabled }: { label: string; hint: string; path: string; set: boolean; placeholder: string; disabled: boolean }) => {
    const { save, isPending } = useSaveHere();
    const [ text, setText ] = useState('');

    const submit = (event: FormEvent) => {
        event.preventDefault();
        save(path, text.trim(), () => {
            setText('');
            toast(`Saved the ${label.toLowerCase()}.`);
        });
    };

    return (
        <form onSubmit={submit}>
            <Labeled label={label} hint={hint}>
                <div className="flex flex-wrap items-center gap-2">
                    <Input
                        type="password"
                        autoComplete="off"
                        value={text}
                        placeholder={set ? 'A new value; the old one is never shown' : placeholder}
                        disabled={disabled || isPending}
                        onChange={event => setText(event.target.value)}
                        className="min-w-0 flex-1"
                    />
                    <Badge tone={set ? 'green' : 'neutral'}>{set ? 'Set' : 'Not set'}</Badge>
                    <Button type="submit" variant="secondary" icon={<Save />} disabled={disabled || isPending || text.trim() === ''}>Save</Button>
                    {set && <Button variant="ghost" disabled={disabled || isPending} onClick={() => save(path, '', () => toast(`Cleared the ${label.toLowerCase()}.`))}>Clear</Button>}
                </div>
            </Labeled>
        </form>
    );
};
