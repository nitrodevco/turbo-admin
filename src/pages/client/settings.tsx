import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { useSaveSetting } from '#/api/settings';
import { toastError } from '#/components/toast';
import { Switch } from '#/components/ui';

/** One of the hotel's settings that is on or off, saved as it is switched. */
export const SettingSwitch = ({ label, hint, path, checked, disabled }: { label: ReactNode; hint?: string; path: string; checked: boolean; disabled: boolean }) => {
    const queryClient = useQueryClient();
    const save = useSaveSetting();

    const change = (next: boolean) => save.mutate({ path, value: JSON.stringify(next) }, {
        // The client's page shows it too.
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: [ 'client' ] }),
        onError: toastError,
    });

    return <Switch label={label} hint={hint} checked={checked} disabled={disabled || save.isPending} onChange={change} />;
};
