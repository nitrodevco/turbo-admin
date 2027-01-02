import { Activity, Armchair, ArrowDownUp, BellRing, Bug, CalendarClock, CalendarDays, ChartColumn, CloudDownload, Coins, DatabaseBackup, Disc3, DoorOpen, Download, Flag, FunnelX, Gauge, Gavel, History, House, ImageIcon, Images, KeyRound, Landmark, Languages, LayoutGrid, Mail, MessageCircle, MessagesSquare, Milestone, MonitorSmartphone, MonitorUp, Package, PackagePlus, Palette, Plug, Puzzle, Recycle, ScrollText, Send, Shield, ShieldCheck, SlidersHorizontal, SquareTerminal, Stamp, Store, SwatchBook, Ticket, Timer, Type, UserRound, Users, Vote } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';

import { usePluginPages } from '#/api/pluginPages';
import { useMe } from '#/api/queries';
import type { MeResponse } from '#/api/types';
import type { TabItem } from '#/components/Tabs';

type Need = keyof Pick<MeResponse, 'canViewRooms' | 'canImportRooms' | 'canViewPlayers' | 'canViewPermissions' | 'canViewCommandLog' | 'canViewChatlog' | 'canViewCatalog' | 'canViewGamedata' | 'canViewSettings' | 'canViewContent' | 'canViewPlugins' | 'canResetPasskeys' | 'canManageRewardTracks' | 'canManageCampaigns' | 'canHandleReports' | 'canViewMessages' | 'canViewTelemetry' | 'canViewApprovals' | 'canBackupDatabase' | 'canUpdateServer'>;

/** One page of the panel: where `g` and its letter go, and what the search offers by name. */
export interface NavItem {
    to: string;
    label: string;
    icon: ReactNode;
    /** Only this path, not the paths under it. */
    end: boolean;
    /** The page's other paths, for a page whose tabs are not under its own (Texts & variables). */
    also?: string[];
    /** The letter after `g` that goes to it (`Shortcuts`); none for a page reached from its hub. */
    key?: string;
    /** What the viewer must be allowed; of several, any one of them. */
    needs?: Need | Need[];
    /** What else the search finds it by: what is on it, in the words staff look for it with. */
    words?: string;
}

const PAGES = {
    dashboard: { to: '/', label: 'Overview', icon: <Gauge />, end: true, key: 'd' },
    import: { to: '/import', label: 'Import', icon: <Download />, end: false, needs: [ 'canViewGamedata', 'canViewCatalog', 'canViewContent', 'canImportRooms', 'canManageRewardTracks' ], words: 'upload install drop file pack zip furniture clothing effect pet chat bubble badge picture sound nitro swf hab room copy build json qx script habbo catalog reward track capture' },
    performance: { to: '/performance', label: 'Performance', icon: <Activity />, end: false, key: 'm' },
    clientHealth: { to: '/client-health', label: 'Client health', icon: <MonitorSmartphone />, end: false, key: 'y', needs: 'canViewTelemetry' },
    usage: { to: '/usage', label: 'Usage', icon: <ChartColumn />, end: false, key: 'j', needs: 'canViewTelemetry' },
    players: { to: '/players', label: 'Players', icon: <Users />, end: false, key: 'p', needs: 'canViewPlayers' },
    reports: { to: '/reports', label: 'Reports', icon: <Flag />, end: false, key: 'q', needs: 'canHandleReports' },
    approvals: { to: '/approvals', label: 'Approvals', icon: <Stamp />, end: false, needs: 'canViewApprovals', words: 'approve deny pending assistant agent mcp ai refund' },
    wordFilter: { to: '/word-filter', label: 'Word filter', icon: <FunnelX />, end: false, needs: 'canHandleReports' },
    rooms: { to: '/rooms', label: 'Rooms', icon: <House />, end: false, key: 'r', needs: 'canViewRooms' },
    roomModels: { to: '/rooms/models', label: 'Room models', icon: <LayoutGrid />, end: false, needs: 'canViewContent', words: 'floor plans heightmap' },
    roomPolls: { to: '/rooms/polls', label: 'Room polls', icon: <Vote />, end: false, needs: 'canViewContent', words: 'questions answers survey' },
    groups: { to: '/groups', label: 'Groups', icon: <Shield />, end: false, key: 'b', needs: 'canViewContent', words: 'guilds forums' },
    badgeParts: { to: '/groups/badge-parts', label: 'Badge parts', icon: <Puzzle />, end: false, needs: 'canViewContent' },
    catalog: { to: '/catalog', label: 'Catalog', icon: <Store />, end: false, key: 'c', needs: 'canViewCatalog' },
    vouchers: { to: '/catalog/vouchers', label: 'Vouchers', icon: <Ticket />, end: false, key: 'u', needs: 'canViewCatalog' },
    songs: { to: '/catalog/songs', label: 'Songs', icon: <Disc3 />, end: false, needs: 'canViewCatalog' },
    recycler: { to: '/catalog/recycler', label: 'Recycler', icon: <Recycle />, end: false, needs: 'canViewCatalog', words: 'ecotron prizes levels odds' },
    discounts: { to: '/catalog/discounts', label: 'Bundle discounts', icon: <PackagePlus />, end: false, needs: 'canViewSettings' },
    hotelView: { to: '/hotel-view', label: 'Hotel view', icon: <Landmark />, end: false, key: 'v', needs: 'canViewGamedata' },
    notices: { to: '/notices', label: 'Notices', icon: <BellRing />, end: false, needs: 'canViewGamedata' },
    rewardTracks: { to: '/reward-tracks', label: 'Reward tracks', icon: <Milestone />, end: false, key: 'w', needs: 'canManageRewardTracks' },
    campaigns: { to: '/campaigns', label: 'Campaigns', icon: <CalendarDays />, end: false, needs: 'canManageCampaigns' },
    onlineRewards: { to: '/online-rewards', label: 'Online rewards', icon: <Timer />, end: false, needs: 'canViewSettings' },
    content: { to: '/content', label: 'Content', icon: <Puzzle />, end: false, key: 't', needs: 'canViewContent', words: 'achievements badges navigator currencies daily tasks quests' },
    packs: { to: '/packs', label: 'Packs', icon: <Package />, end: false, needs: 'canViewContent', words: 'content pack install import zip export share make update rooms catalog pages achievements' },
    updates: { to: '/gamedata/updates', label: 'Sync & publish', icon: <ArrowDownUp />, end: false, key: 'g', needs: 'canViewGamedata', words: 'habbo updates sync take in download client files checks broken assets sources history' },
    library: { to: '/gamedata/library', label: 'Library', icon: <Armchair />, end: false, key: 'f', needs: 'canViewGamedata', words: 'furniture definitions furnidata logic bundles clothing figures effects pets palettes breeds pet speech lines hand items vending badges' },
    media: { to: '/gamedata/media', label: 'Media library', icon: <Images />, end: false, needs: 'canViewGamedata', words: 'images pictures upload picker web_promo c_images icons assets photos' },
    texts: { to: '/gamedata/products', also: [ '/gamedata/texts', '/gamedata/variables' ], label: 'Texts & variables', icon: <Languages />, end: false, key: 'x', needs: 'canViewGamedata', words: 'product data external texts variables' },
    publish: { to: '/gamedata/updates/publish', label: 'Publish', icon: <Send />, end: false, key: 'n', needs: 'canViewGamedata', words: 'targets upload send cdn ftp sftp unpublished pending' },
    themes: { to: '/appearance/themes', label: 'Themes', icon: <Palette />, end: false, key: 'z', needs: 'canViewPlugins', words: 'look design styles extends habbo theme.json template patches modifications ops applied unmatched ineffective outdated client update broken missing elements' },
    studio: { to: '/appearance/studio', label: 'Theme studio', icon: <SwatchBook />, end: false, needs: 'canViewPlugins', words: 'design windows templates keys skins sprites overlays nine-slice theme sheet pictures replace upload set sync elements style properties colours colors fonts frame art purse catalogue position loading screen inspector changes undo' },
    images: { to: '/appearance/images', label: 'Images', icon: <ImageIcon />, end: false, needs: 'canViewPlugins', words: 'upload art icons pictures styles folder' },
    chatBubbles: { to: '/appearance/chat-bubbles', label: 'Chat bubbles', icon: <MessageCircle />, end: false, needs: 'canViewContent', words: 'chat styles speech bubbles chatstyles club staff art reg points' },
    appearanceTexts: { to: '/appearance/texts', label: 'Texts', icon: <Type />, end: false, needs: 'canViewGamedata', words: 'captions labels shown text window phrases' },
    permissions: { to: '/permissions', label: 'Permissions', icon: <KeyRound />, end: false, key: 'k', needs: 'canViewPermissions' },
    staff: { to: '/staff', label: 'Staff passkeys', icon: <ShieldCheck />, end: false, key: 's', needs: 'canResetPasskeys' },
    commandLog: { to: '/logs/command-log', label: 'Command log', icon: <ScrollText />, end: false, key: 'l', needs: 'canViewCommandLog' },
    chatlog: { to: '/logs/chat-log', label: 'Chat log', icon: <MessagesSquare />, end: false, key: 'h', needs: 'canViewChatlog' },
    messages: { to: '/logs/messages', label: 'Messages', icon: <Mail />, end: false, needs: 'canViewMessages' },
    currencyLog: { to: '/logs/currency-log', label: 'Currency', icon: <Coins />, end: false, needs: 'canViewPlayers' },
    roomVisits: { to: '/logs/room-visits', label: 'Room visits', icon: <DoorOpen />, end: false, needs: 'canViewPlayers' },
    sanctions: { to: '/logs/sanctions', label: 'Sanctions', icon: <Gavel />, end: false, needs: 'canViewPlayers', words: 'bans banned cautions warnings moderation punishments' },
    permissionLog: { to: '/logs/permission-log', label: 'Permission log', icon: <History />, end: false, needs: 'canViewPermissions' },
    settings: { to: '/settings', label: 'Settings', icon: <SlidersHorizontal />, end: false, key: 'e', needs: 'canViewSettings' },
    client: { to: '/client', label: 'Client', icon: <MonitorUp />, end: false, needs: 'canViewSettings', words: 'release deploy publish build git repository branch github gitlab token commit push auto deploy target folder ftp sftp packet ids shuffle revision encryption key roll back' },
    database: { to: '/database', label: 'Database', icon: <DatabaseBackup />, end: false, needs: 'canBackupDatabase', words: 'backup sql dump export download tables mysql' },
    hotelUpdates: { to: '/updates', label: 'Updates', icon: <CloudDownload />, end: false, needs: 'canUpdateServer', words: 'update upgrade version deploy automatic server panel website release restart new commits' },
    plugins: { to: '/plugins', label: 'Plugins', icon: <Plug />, end: true, key: 'i', needs: 'canViewPlugins' },
    pluginSchedule: { to: '/plugins/schedule', label: 'Schedule', icon: <CalendarClock />, end: false, needs: 'canViewPlugins' },
    pluginAi: { to: '/plugins/ai', label: 'AI', icon: <MessagesSquare />, end: false, needs: 'canViewPlugins' },
    console: { to: '/console', label: 'Console', icon: <SquareTerminal />, end: false, key: 'o' },
    account: { to: '/account', label: 'Account', icon: <UserRound />, end: false, key: 'a' },
} satisfies Record<string, NavItem>;

type PageName = keyof typeof PAGES;

/**
 * A place in the navigation: one entry that holds one page or several alike, whose header shows
 * them as tabs (the command log and the chat log are both under Logs). It goes to the first of
 * them the viewer may open, and shows only when there is one.
 */
export interface NavEntry {
    label: string;
    icon: ReactNode;
    pages: PageName[];
    /** A line about it, shown when its entry in the sidebar is pointed at. */
    hint: string;
    /** A plugin's page: where it is, which holds no page of the panel's own. */
    path?: string;
    /** A count shown by its name: what waits for the viewer (approvals to decide, files to publish). */
    counter?: 'approvals' | 'publish';
}

export interface NavSection {
    /** None for the first, which stands above the rest. */
    label: string | null;
    entries: NavEntry[];
}

const OVERVIEW: NavEntry = { label: 'Overview', icon: <Gauge />, pages: [ 'dashboard', 'performance', 'clientHealth', 'usage' ], hint: 'The hotel now, how the server and the clients run, and what players use' };
const LOGS: NavEntry = { label: 'Logs', icon: <ScrollText />, pages: [ 'commandLog', 'chatlog', 'messages', 'currencyLog', 'roomVisits', 'sanctions', 'permissionLog' ], hint: 'Commands run, chat in rooms, private messages, wallet changes, room visits, bans and cautions, permission changes' };
const MODERATION: NavEntry = { label: 'Moderation', icon: <Flag />, pages: [ 'reports', 'wordFilter' ], hint: 'Calls for help players send, and the word filter' };
const ROOMS: NavEntry = { label: 'Rooms', icon: <House />, pages: [ 'rooms', 'roomModels', 'roomPolls' ], hint: 'Rooms, who is in them, their settings, the models they are built on, and their polls' };
const GROUPS: NavEntry = { label: 'Groups', icon: <Shield />, pages: [ 'groups', 'badgeParts' ], hint: 'Groups, their members, and badge parts' };
const PLUGINS: NavEntry = { label: 'Plugins', icon: <Plug />, pages: [ 'plugins', 'pluginSchedule', 'pluginAi' ], hint: 'What the server loaded, turning it off or on, its scheduled tasks and AI' };
const ACCESS: NavEntry = { label: 'Access', icon: <KeyRound />, pages: [ 'permissions', 'staff' ], hint: 'Groups, nodes and staff passkeys' };
const THEMES: NavEntry = { label: 'Themes', icon: <Palette />, pages: [ 'studio', 'themes', 'images', 'appearanceTexts' ], hint: 'The theme studio (windows and skins), every theme with who gets it and its patches, and its images and texts' };

const SECTIONS: NavSection[] = [
    { label: null, entries: [ OVERVIEW, { label: 'Import', icon: <Download />, pages: [ 'import' ], hint: 'Bring anything in: packs, furniture, clothing, chat bubbles, badges, pictures, sounds, rooms and captures' } ] },
    {
        label: 'Community',
        entries: [
            { label: 'Players', icon: <Users />, pages: [ 'players' ], hint: 'Find a player, act on them' },
            MODERATION,
            ROOMS,
            GROUPS,
        ],
    },
    {
        label: 'Shop',
        entries: [ { label: 'Catalog', icon: <Store />, pages: [ 'catalog', 'vouchers', 'songs', 'recycler', 'discounts' ], hint: 'Pages, offers, vouchers, songs, recycler prizes and bundle discounts' } ],
    },
    {
        label: 'World',
        entries: [
            { label: 'Hotel view', icon: <Landmark />, pages: [ 'hotelView' ], hint: 'The reception players land in' },
            { label: 'Notices', icon: <BellRing />, pages: [ 'notices' ], hint: 'The new feature notices under the purse: words, look, links and order' },
            { label: 'Reward tracks', icon: <Milestone />, pages: [ 'rewardTracks' ], hint: 'Progression tracks: tasks, prizes and premium' },
            { label: 'Campaigns', icon: <CalendarDays />, pages: [ 'campaigns' ], hint: 'Gift calendars: a door a day, each with a gift' },
            { label: 'Online rewards', icon: <Timer />, pages: [ 'onlineRewards' ], hint: 'Currency paid to players for time online' },
            { label: 'Content', icon: <Puzzle />, pages: [ 'content' ], hint: 'Achievements, badges, the navigator, currencies' },
            { label: 'Packs', icon: <Package />, pages: [ 'packs' ], hint: 'Ready-made content to install: rooms, catalog pages, achievements and more, and making a pack of your own' },
        ],
    },
    {
        // Everything a designer changes, in one place: the themes (the studio first, then the list of them and the raw editors, as tabs) and the chat bubbles.
        label: 'Appearance',
        entries: [
            THEMES,
            { label: 'Chat bubbles', icon: <MessageCircle />, pages: [ 'chatBubbles' ], hint: 'The bubbles players speak in, drawn as the game draws them' },
        ],
    },
    {
        label: 'Gamedata',
        entries: [
            // Both steps from Habbo to players in one place: taking in puts it on this server, and only publishing sends it to players' clients.
            { label: 'Sync & publish', icon: <ArrowDownUp />, pages: [ 'updates', 'publish' ], hint: 'Take in what Habbo has, then publish it to where players\' clients load it', counter: 'publish' },
            { label: 'Library', icon: <Armchair />, pages: [ 'library' ], hint: 'Furniture, clothing, effects, pets, hand items and badges' },
            { label: 'Media library', icon: <Images />, pages: [ 'media' ], hint: 'Every image the hotel shows: find, upload, see where it is used' },
            { label: 'Texts & variables', icon: <Languages />, pages: [ 'texts' ], hint: 'Product data, external texts and variables' },
        ],
    },
    {
        label: 'Staff',
        entries: [
            ACCESS,
            { label: 'Approvals', icon: <Stamp />, pages: [ 'approvals' ], hint: 'What assistants, agents and plugins asked to do, waiting for a yes', counter: 'approvals' },
            LOGS,
        ],
    },
    {
        label: 'Server',
        entries: [
            { label: 'Settings', icon: <SlidersHorizontal />, pages: [ 'settings' ], hint: 'How the server is set up' },
            { label: 'Client', icon: <MonitorUp />, pages: [ 'client' ], hint: 'The client players load: building it from its git repository, and where it is published' },
            { label: 'Updates', icon: <CloudDownload />, pages: [ 'hotelUpdates' ], hint: 'Newer versions of the hotel: what they bring, putting them live, and whether that goes by itself' },
            { label: 'Database', icon: <DatabaseBackup />, pages: [ 'database' ], hint: 'Back up tables and download them as SQL' },
            PLUGINS,
            { label: 'Console', icon: <SquareTerminal />, pages: [ 'console' ], hint: 'Run the hotel\'s commands' },
        ],
    },
];

/** Whether a path is a page's or under it. */
const isAt = (pathname: string, page: NavItem) =>
    [ page.to, ...(page.also ?? []) ].some(to => (page.end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)));

const allowed = (me: MeResponse | undefined, page: NavItem) => !page.needs || [ page.needs ].flat().some(need => !!me?.[need]);

/** An entry as the viewer has it: where it goes, and the pages it holds that they may open. */
export interface ShownEntry extends NavEntry {
    to: string;
    shown: NavItem[];
}

/** The icons a plugin's page may name; any other is a plug. */
const PLUGIN_ICONS: Record<string, ReactNode> = { bug: <Bug />, puzzle: <Puzzle />, scroll: <ScrollText />, users: <Users /> };

/**
 * The pages live plugins add to the navigation, those the viewer may see: under Plugins, below the
 * panel's own, and gone as soon as the plugin is reloaded without them, turned off or taken away.
 */
const usePluginEntries = (): ShownEntry[] => {
    const { data: plugins } = usePluginPages();

    return (plugins ?? []).flatMap(plugin => plugin.pages.filter(page => page.nav).map((page) => {
        const to = `/plugin/${plugin.key}/${page.id}`;
        const icon = PLUGIN_ICONS[page.icon ?? ''] ?? <Plug />;

        return { label: page.title, icon, pages: [], hint: `From the plugin ${plugin.name}`, path: `/plugin/${plugin.key}/`, to, shown: [ { to, label: page.title, icon, end: false } ] };
    }));
};

/** The navigation's sections, with only the entries the signed-in player may open. */
export const useNav = (): { label: string | null; entries: ShownEntry[] }[] => {
    const { data: me } = useMe();
    const plugins = usePluginEntries();

    return [ ...SECTIONS, { label: 'Plugins', entries: [] } ]
        .map(section => ({
            label: section.label,
            entries: section.entries
                .map((entry) => {
                    const shown = entry.pages.map(name => PAGES[name] as NavItem).filter(page => allowed(me, page));

                    return { ...entry, shown, to: shown[0]?.to ?? '' };
                })
                .filter(entry => entry.shown.length > 0),
        }))
        .map(section => (section.label === 'Plugins' ? { ...section, entries: plugins } : section))
        .filter(section => section.entries.length > 0);
};

/** Every page the signed-in player may open, the account too: where `g` and a letter go, and what the search offers by name. */
export const usePages = (): NavItem[] => {
    const { data: me } = useMe();

    return Object.values(PAGES).filter(page => allowed(me, page));
};

/** The page open now, the deepest that holds the path (Songs, not Catalog). */
const pageAt = (pathname: string) =>
    (Object.values(PAGES) as NavItem[])
        .filter(page => isAt(pathname, page))
        .sort((a, b) => b.to.length - a.to.length)[0];

/**
 * The navigation's entry for the page open now: a room's pages are under Rooms. A page with no
 * entry of its own (the account) stands as its own; none for a path no page holds.
 */
export const useActiveNavItem = (): NavEntry | undefined => {
    const { pathname } = useLocation();
    const page = pageAt(pathname);

    if (!page)
        return undefined;

    return SECTIONS.flatMap(section => section.entries).find(entry => entry.pages.some(name => PAGES[name] === page))
        ?? { label: page.label, icon: page.icon, pages: [], hint: '' };
};

/** Whether an entry holds the page open now. */
export const useIsActive = () => {
    const { pathname } = useLocation();
    const page = pageAt(pathname);

    return (entry: NavEntry) => (entry.path ? pathname.startsWith(entry.path) : !!page && entry.pages.some(name => PAGES[name] === page));
};

/**
 * The tabs of an entry that holds several pages, for its pages' headers: each a link to its page,
 * the one open now chosen. Only the pages the viewer may open; none at all when that is one.
 */
export const useHubTabs = (hub: 'overview' | 'logs' | 'rooms' | 'groups' | 'moderation' | 'plugins' | 'themes'): { items: TabItem[]; value: string } | undefined => {
    const { data: me } = useMe();
    const { pathname } = useLocation();
    const entry = { overview: OVERVIEW, logs: LOGS, rooms: ROOMS, groups: GROUPS, moderation: MODERATION, plugins: PLUGINS, themes: THEMES }[hub];
    const pages = entry.pages.map(name => PAGES[name] as NavItem).filter(page => allowed(me, page));

    if (pages.length < 2)
        return undefined;

    return {
        items: pages.map(page => ({ value: page.to, label: page.label, icon: page.icon, to: page.to })),
        // The deepest that holds the path: Badge parts, not the Groups above it.
        value: pages.find(page => page === pageAt(pathname))?.to ?? pages[0]!.to,
    };
};
