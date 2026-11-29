import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { readWindowsAgain } from '#/api/windows';
import { WorkingOnPicker } from '#/appearance/WorkingOnPicker';
import { toastError } from '#/components/toast';
import { Button, PageBody, PageHeader, Segmented } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { usePathTab } from '#/lib/tabs';

import { PicturesTab } from './skins/PicturesTab';
import { SkinsTab } from './skins/SkinsTab';
import { WindowsTab } from './windows/WindowsTab';

const TABS = [
    { value: 'windows', label: 'Windows', to: '/appearance/windows/windows' },
    { value: 'skins', label: 'Skins', to: '/appearance/windows/skins' },
    { value: 'pictures', label: 'Pictures', to: '/appearance/windows/pictures' },
];

/**
 * Windows & skins, laid out as nitro-studio's client UI pages: the game's windows by the bundle each
 * ships in - each drawn by the game, with its element tree, the patches on it and what clients
 * report of them (its Templates); the skins as a gallery of styles by part, each drawn as players
 * see it, with its states, sprites and the windows drawing it (its Styles); and every sprite of the
 * theme sheet, replaced by a file dropped on it (its Pictures). From the client's own
 * `template-index.json`, `skins.json` and theme sheet; a replacement lands in the theme worked on,
 * picked at the top right.
 */
export const WindowsPage = () => {
    const [ tab, toTab ] = usePathTab(TABS.map(x => x.value));
    const hubTabs = useHubTabs('themes');
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    if (toTab) return toTab;

    const tabs: Record<string, ReactNode> = { windows: <WindowsTab />, skins: <SkinsTab />, pictures: <PicturesTab /> };

    return (
        <>
            <PageHeader title="Windows & skins" tabs={hubTabs} description="The client's windows, skins and pictures as it draws them: a replacement goes into the theme worked on">
                <Button variant="secondary" icon={<RefreshCw />} title="Read the client's files again, after a new client is deployed" onClick={() => void readWindowsAgain(queryClient).catch(toastError)}>Read again</Button>
                <WorkingOnPicker header />
            </PageHeader>
            <PageBody wide still className="flex flex-col gap-3">
                {/* The header's tabs are the themes' pages: windows, skins or pictures is chosen here. */}
                <div className="self-start">
                    <Segmented label="Show" value={tab} onChange={value => void navigate(TABS.find(x => x.value === value)!.to, { replace: true })} options={TABS} />
                </div>
                {tabs[tab]}
            </PageBody>
        </>
    );
};
