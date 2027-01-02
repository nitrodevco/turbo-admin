import { Download } from 'lucide-react';

import { ButtonLink, PageBody, PageHeader } from '#/components/ui';
import { importTo } from '#/lib/importTo';
import { usePathTab } from '#/lib/tabs';
import { BundleKindTab } from '#/pages/assets/BundleKindTab';

import { FiguresTab } from './FiguresTab';
import { GamedataLoaded, RunningJob } from './frame';
import { FurnitureTab } from './FurnitureTab';
import { HandItemsPage } from './HandItemsPage';
import { MediaTab } from './MediaTab';
import { PetsTab } from './PetsTab';
import { useFoundKey, useGamedata } from './state';

const TABS = [
    { value: 'furniture', label: 'Furniture' },
    { value: 'clothing', label: 'Clothing' },
    { value: 'effects', label: 'Effects' },
    { value: 'pets', label: 'Pets' },
    { value: 'hand-items', label: 'Hand items' },
    { value: 'badges', label: 'Badges' },
    { value: 'media', label: 'Media' },
].map(x => ({ ...x, to: `/gamedata/library/${x.value}` }));

/**
 * The library: what the hotel's rooms and avatars are drawn from, each kind in a tab with its data
 * and its bundles together - furniture, clothing (and its colours), effects, pets (each type with
 * its palettes and what it says), hand items, the badges' pictures, and every other image the
 * hotel can show. What Habbo has waiting for a kind is a line at the top, reviewed and taken in on
 * Sync & publish. A file of the hotel's own is brought in on the Import page.
 */
export const LibraryPage = () => {
    const state = useGamedata();
    const [ tab, toTab ] = usePathTab(TABS.map(x => x.value));
    const found = useFoundKey();

    if (toTab)
        return toTab;

    return (
        <>
            <PageHeader
                title="Library"
                tabs={{ items: TABS, value: tab }}
            >
                {state.canManage && <ButtonLink to={tab === 'media' ? importTo('c_images/web_promo/') : '/import'} variant="primary" icon={<Download />}>Import</ButtonLink>}
            </PageHeader>
            <PageBody>
                <GamedataLoaded state={state}>
                    {status => (
                        <>
                            <RunningJob canManage={state.canManage} />
                            {tab === 'furniture' && <FurnitureTab key={found} status={status} />}
                            {tab === 'clothing' && <FiguresTab key={found} status={status} />}
                            {tab === 'effects' && <BundleKindTab key={found} kind="effect" status={status} canManage={state.canManage} />}
                            {tab === 'pets' && <PetsTab key={found} status={status} canManage={state.canManage} />}
                            {tab === 'hand-items' && <HandItemsPage />}
                            {tab === 'badges' && <BundleKindTab key={found} kind="badge" status={status} canManage={state.canManage} />}
                            {tab === 'media' && <MediaTab />}
                        </>
                    )}
                </GamedataLoaded>
            </PageBody>
        </>
    );
};
