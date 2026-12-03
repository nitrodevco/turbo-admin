import { useCanManageContent } from '#/api/content';
import { useMe } from '#/api/queries';
import { PageBody, PageHeader } from '#/components/ui';
import { ChatStylesTab } from '#/pages/content/ChatStylesTab';
import { WaitingChatStyles } from '#/pages/gamedata/HabboChatStyles';

/**
 * Appearance > Chat bubbles: the chat bubbles players speak in, with the rest of what a designer
 * changes - each drawn as a room draws it, changed in place, copied, or given new art. Their looks
 * are taken in from Habbo's client (or a bundle file) on Sync & publish, where the line over the
 * styles leads when Habbo has changes. A theme brings its own as data (its `chatstyles/` folder).
 */
export const ChatBubblesPage = () => {
    const canManage = useCanManageContent();
    const canViewGamedata = useMe().data?.canViewGamedata ?? false;

    return (
        <>
            <PageHeader title="Chat bubbles" />
            <PageBody>
                {canViewGamedata && <WaitingChatStyles />}
                <ChatStylesTab canManage={canManage} />
            </PageBody>
        </>
    );
};
