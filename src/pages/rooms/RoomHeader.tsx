import { Armchair, Bot, House, MessagesSquare, Package, PawPrint, Settings } from 'lucide-react';
import { useState } from 'react';

import { useMe } from '#/api/queries';
import type { RoomDetailResponse } from '#/api/types';
import type { TabItem } from '#/components/Tabs';
import { Button, ButtonLink, ErrorNotice, LiveBadge, PageHeader, SuccessNotice } from '#/components/ui';
import { useRememberRecent } from '#/lib/recent';
import { PackageDialog } from '#/pages/plugins/PackageDialog';

import { doorModeLabel } from './labels';

/**
 * The header of a room's pages: its name, the facts that identify it, whether it is live, its
 * chat log and its export (for staff who may have them), and its tabs. Export opens Make a pack
 * with the room chosen: the room leaves as a plugin another hotel installs, so it is offered to
 * staff who see the Plugins page. Settings is a tab only for staff who may change them. A
 * player's pages have the same header (`PlayerHeader`).
 */
export const RoomHeader = ({ id, room, tab }: { id: number; room: RoomDetailResponse | undefined; tab: 'overview' | 'furniture' | 'bots' | 'pets' | 'settings' }) => {
    useRememberRecent('room', id, room?.name);
    const me = useMe().data;
    const [ exporting, setExporting ] = useState(false);

    const tabs: TabItem[] = [
        { value: 'overview', label: 'Overview', icon: <House />, to: `/rooms/${id}/overview` },
        { value: 'furniture', label: 'Furniture', icon: <Armchair />, to: `/rooms/${id}/furniture` },
        { value: 'bots', label: 'Bots', icon: <Bot />, to: `/rooms/${id}/bots` },
        { value: 'pets', label: 'Pets', icon: <PawPrint />, to: `/rooms/${id}/pets` },
        ...(room?.can.editSettings ? [ { value: 'settings', label: 'Settings', icon: <Settings />, to: `/rooms/${id}/settings` } ] : []),
    ];

    return (
        <PageHeader
            title={room?.name ?? `Room #${id}`}
            back={{ to: '/rooms', label: 'Rooms' }}
            tabs={{ items: tabs, value: tab }}
            description={room && [
                `#${room.id}`,
                `owner ${room.ownerName}`,
                room.publicCategoryName ?? room.categoryName,
                `${doorModeLabel(room.doorMode).toLowerCase()} door`,
            ].filter(Boolean).join(' · ')}
        >
            {room && (
                <LiveBadge live={room.isLoaded}>
                    {room.isLoaded ? `Live, ${room.playersInside.length} of ${room.playersMax}` : 'Not loaded'}
                </LiveBadge>
            )}
            {me?.canViewChatlog && <ButtonLink to={`/logs/chat-log?${new URLSearchParams({ room: String(id) })}`} icon={<MessagesSquare />}>Chat</ButtonLink>}
            {room && me?.canExportRooms && me.canViewPlugins && (
                <Button variant="secondary" icon={<Package />} title="Put the room into a pack, which any Turbo hotel installs on its Plugins page" onClick={() => setExporting(true)}>
                    Export
                </Button>
            )}
            {room && exporting && (
                <PackageDialog
                    pluginKey="hotel"
                    pack
                    open
                    preset={{ key: `room-${room.id}`, name: room.name, content: { rooms: [ String(room.id) ] } }}
                    onClose={() => setExporting(false)}
                />
            )}
        </PageHeader>
    );
};

/** The answer to the last action on the room: its sentence, or why it was refused. */
export const ActionOutcome = ({ message, error }: { message: string | undefined; error: unknown }) => {
    if (error)
        return <ErrorNotice error={error} />;

    return message ? <SuccessNotice>{message}</SuccessNotice> : null;
};
