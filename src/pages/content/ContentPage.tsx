import { useCanManageContent } from '#/api/content';
import { PageBody, PageHeader, Panel, TextLink } from '#/components/ui';
import { usePathTab } from '#/lib/tabs';

import { AchievementsTab } from './AchievementsTab';
import { BadgesTab } from './BadgesTab';
import { CurrenciesTab } from './CurrenciesTab';
import { DailyTasksTab } from './DailyTasksTab';
import { NavigatorTab } from './NavigatorTab';
import { PetsTab } from './PetsTab';
import { PollsTab } from './PollsTab';
import { QuestsTab } from './QuestsTab';
import { RoomModelsTab } from './RoomModelsTab';

const TABS = [
    { value: 'achievements', label: 'Achievements' },
    { value: 'badges', label: 'Badges' },
    { value: 'navigator', label: 'Navigator' },
    { value: 'room-models', label: 'Room models' },
    { value: 'pets', label: 'Pets' },
    { value: 'currencies', label: 'Currencies' },
    { value: 'chat-styles', label: 'Chat styles' },
    { value: 'daily-tasks', label: 'Daily tasks' },
    { value: 'quests', label: 'Quests' },
    { value: 'polls', label: 'Room polls' },
].map(x => ({ ...x, to: `/content/${x.value}` }));

/**
 * The game's content: what players earn, wear, find and meet - achievements, badges, the
 * navigator, the room models rooms are built on, pets, the currencies wallets hold, and the daily tasks, quests and room
 * polls players do.
 * Each change is made at once.
 */
export const ContentPage = () => {
    const [ tab, toTab ] = usePathTab(TABS.map(x => x.value));
    const canManage = useCanManageContent();

    if (toTab)
        return toTab;

    return (
        <>
            <PageHeader
                title="Content"
                tabs={{ items: TABS, value: tab }}
            />
            <PageBody>
                {tab === 'achievements' && <AchievementsTab />}
                {tab === 'badges' && <BadgesTab canManage={canManage} />}
                {tab === 'navigator' && <NavigatorTab canManage={canManage} />}
                {tab === 'room-models' && <RoomModelsTab />}
                {tab === 'pets' && <PetsTab canManage={canManage} />}
                {tab === 'currencies' && <CurrenciesTab canManage={canManage} />}
                {tab === 'chat-styles' && (
                    <Panel title="Chat styles">
                        <p className="p-4 text-sm">
                            {'Edit them, and see each drawn as the game draws it, under '}
                            <TextLink inline to="/appearance/chat-bubbles">Appearance &gt; Chat bubbles</TextLink>
                            .
                        </p>
                    </Panel>
                )}
                {tab === 'daily-tasks' && <DailyTasksTab />}
                {tab === 'quests' && <QuestsTab />}
                {tab === 'polls' && <PollsTab />}
            </PageBody>
        </>
    );
};
