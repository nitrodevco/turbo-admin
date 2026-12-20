import { RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { planPluginContent, type Plugin, type PluginContentStatus, useInstallPluginContent } from '#/api/plugins';
import { Button, WarningNotice } from '#/components/ui';

import { ContentPlanDialog } from './ContentPlanDialog';
import { ContentReport } from './ContentReport';

/**
 * What the hotel holds of a plugin's content (its `content/` folder): each section's rows as the
 * plugin gave them, adopted them, or as the hotel keeps, awaits, refused or removed them. A
 * plugin whose content was installed from another version than it has now, or never in full,
 * says so. Staff who may install it install its content again, after the same plan a package
 * gets: what waited is tried again, and what the hotel changed or deleted is left alone.
 */
export const PluginContentTab = ({ plugin, status, canInstall }: { plugin: Plugin; status: PluginContentStatus; canInstall: boolean }) => {
    const [ installing, setInstalling ] = useState(false);
    const install = useInstallPluginContent();
    const brings = status.brings.length > 0;
    const behind = brings && status.ledger.version !== status.version;

    return (
        <div className="flex flex-col gap-3">
            {behind && (
                <WarningNotice>
                    {status.ledger.version === null
                        ? 'Its content has not been installed in full.'
                        : `Its content was last installed from ${status.ledger.version}; the plugin is ${status.version ?? 'another version'} now.`}
                    {' Install it again to bring the hotel up to date.'}
                </WarningNotice>
            )}
            <ContentReport report={status.ledger} empty="The hotel holds nothing of its content." />
            {brings && canInstall && (
                <Button variant="secondary" icon={<RefreshCw />} onClick={() => setInstalling(true)} className="self-start">
                    Install its content again
                </Button>
            )}
            {installing && (
                <ContentPlanDialog
                    title={`Install the content of ${plugin.name ?? plugin.key} again`}
                    note="Read from its folder as it is now. What the hotel has as the plugin gave it is brought up to date; what waited is tried again."
                    confirm="Install content"
                    icon={<RefreshCw />}
                    plan={overwrite => planPluginContent(plugin.key, overwrite)}
                    run={overwrite => install.mutateAsync({ key: plugin.key, overwrite })}
                    onClose={() => setInstalling(false)}
                />
            )}
        </div>
    );
};
