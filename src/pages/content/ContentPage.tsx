import { useCanManageContent } from '#/api/content';
import { PageBody, PageHeader } from '#/components/ui';
import { usePathTab } from '#/lib/tabs';

import { AchievementsTab } from './AchievementsTab';
import { BadgesTab } from './BadgesTab';
import { CurrenciesTab } from './CurrenciesTab';
import { DailyTasksTab } from './DailyTasksTab';
import { NavigatorTab } from './NavigatorTab';
import { QuestsTab } from './QuestsTab';

const TABS = [
    { value: 'achievements', label: 'Achievements' },
    { value: 'badges', label: 'Badges' },
    { value: 'navigator', label: 'Navigator' },
    { value: 'currencies', label: 'Currencies' },
    { value: 'daily-tasks', label: 'Daily tasks' },
    { value: 'quests', label: 'Quests' },
].map(x => ({ ...x, to: `/content/${x.value}` }));

/**
 * The game's content: what players earn, wear, find and meet - achievements, badges, the
 * navigator, the currencies wallets hold, and the daily tasks and quests players do. Pets are in
 * the library, each type with its bundle; chat styles are under Appearance > Chat bubbles; room
 * models and room polls are under Rooms.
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
                {tab === 'currencies' && <CurrenciesTab canManage={canManage} />}
                {tab === 'daily-tasks' && <DailyTasksTab />}
                {tab === 'quests' && <QuestsTab />}
            </PageBody>
        </>
    );
};
