import { Activity, Armchair, ArrowDownUp, BellRing, Bug, Building2, CalendarClock, CalendarDays, ChartColumn, CloudDownload, Coins, Compass, DatabaseBackup, Disc3, DoorOpen, Download, Flag, FunnelX, Gauge, Gavel, Gift, History, House, ImageIcon, Images, KeyRound, Landmark, Languages, LayoutGrid, ListChecks, ListTodo, ListTree, Mail, Medal, MessageCircle, MessagesSquare, Milestone, MonitorSmartphone, MonitorUp, Package, PackagePlus, Palette, Plug, Puzzle, Recycle, ScrollText, Send, Shield, ShieldCheck, SlidersHorizontal, SquareTerminal, Stamp, Store, SwatchBook, Target, Ticket, Timer, Trophy, Type, UserRound, UserRoundCog, UserRoundSearch, Users, Vote } from 'lucide-react';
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
    /** Its whole name, which the search and the shortcuts show by itself. */
    label: string;
    /** Its name among its place's tabs, where the place's own says the rest (Images, on the Catalog's). */
    tab?: string;
    icon: ReactNode;
    /** Only this path, not the paths under it. */
    end: boolean;
    /** The page's other paths, for a page whose own tabs or views are not under its first (Texts & variables). */
    also?: string[];
    /** The letter after `g` that goes to it (`Shortcuts`); none for a page reached from its place. */
    key?: string;
    /** What the viewer must be allowed; of several, any one of them. */
    needs?: Need | Need[];
    /** What else the search finds it by: what is on it, in the words staff look for it with. */
    words?: string;
}

/** Every page, in the sidebar's order, which the search lists them in too. */
const PAGES = {
    dashboard: { to: '/', label: 'Overview', icon: <Gauge />, end: true, key: 'd' },
    performance: { to: '/performance', label: 'Performance', icon: <Activity />, end: false, key: 'm' },
    clientHealth: { to: '/client-health', label: 'Client health', icon: <MonitorSmartphone />, end: false, key: 'y', needs: 'canViewTelemetry' },
    usage: { to: '/usage', label: 'Usage', icon: <ChartColumn />, end: false, key: 'j', needs: 'canViewTelemetry' },

    players: { to: '/players', label: 'Players', icon: <Users />, end: false, key: 'p', needs: 'canViewPlayers' },
    reports: { to: '/reports', label: 'Reports', icon: <Flag />, end: false, key: 'q', needs: 'canHandleReports' },
    wordFilter: { to: '/word-filter', label: 'Word filter', icon: <FunnelX />, end: false, needs: 'canHandleReports' },
    chatlog: { to: '/logs/chat-log', label: 'Chat log', icon: <MessagesSquare />, end: false, key: 'h', needs: 'canViewChatlog' },
    messages: { to: '/logs/messages', label: 'Messages', icon: <Mail />, end: false, needs: 'canViewMessages' },
    roomVisits: { to: '/logs/room-visits', label: 'Room visits', icon: <DoorOpen />, end: false, needs: 'canViewPlayers' },
    currencyLog: { to: '/logs/currency-log', label: 'Currency log', tab: 'Currency', icon: <Coins />, end: false, needs: 'canViewPlayers' },
    sanctions: { to: '/logs/sanctions', label: 'Sanctions', icon: <Gavel />, end: false, needs: 'canViewPlayers', words: 'bans banned cautions warnings moderation punishments' },
    commandLog: { to: '/logs/command-log', label: 'Command log', icon: <ScrollText />, end: false, key: 'l', needs: 'canViewCommandLog' },
    permissionLog: { to: '/logs/permission-log', label: 'Permission log', icon: <History />, end: false, needs: 'canViewPermissions' },
    rooms: { to: '/rooms', label: 'Rooms', icon: <House />, end: false, key: 'r', needs: 'canViewRooms' },
    navigator: { to: '/rooms/navigator', label: 'Navigator', icon: <Compass />, end: false, needs: 'canViewContent', words: 'room categories event categories tabs staff only lowest rank content' },
    publicRooms: { to: '/rooms/public', label: 'Public rooms', icon: <Building2 />, end: false, needs: 'canViewContent', words: 'navigator public tab official categories staff picks' },
    roomModels: { to: '/rooms/models', label: 'Room models', icon: <LayoutGrid />, end: false, needs: 'canViewContent', words: 'floor plans heightmap' },
    roomPolls: { to: '/rooms/polls', label: 'Room polls', icon: <Vote />, end: false, needs: 'canViewContent', words: 'questions answers survey' },
    groups: { to: '/groups', label: 'Groups', icon: <Shield />, end: false, key: 'b', needs: 'canViewContent', words: 'guilds forums' },
    badgeParts: { to: '/groups/badge-parts', label: 'Badge parts', icon: <Puzzle />, end: false, needs: 'canViewContent' },

    catalog: { to: '/catalog/editor', label: 'Catalog', tab: 'Editor', icon: <Store />, end: false, key: 'c', needs: 'canViewCatalog', words: 'shop pages offers prices front page featured limited club gifts publish' },
    catalogImages: { to: '/catalog/images', label: 'Catalog images', tab: 'Images', icon: <Images />, end: false, needs: 'canViewCatalog', words: 'pictures icons headlines teasers' },
    catalogAudit: { to: '/catalog/audit/missing', also: [ '/catalog/audit/duplicates' ], label: 'Catalog audit', tab: 'Audit', icon: <ListChecks />, end: false, needs: 'canViewCatalog', words: 'furniture not sold missing sold twice duplicates' },
    catalogBackups: { to: '/catalog/backups', label: 'Catalog backups', tab: 'Backups', icon: <DatabaseBackup />, end: false, needs: 'canViewCatalog', words: 'restore roll back' },
    discounts: { to: '/catalog/discounts', label: 'Bundle discounts', tab: 'Discounts', icon: <PackagePlus />, end: false, needs: 'canViewSettings' },
    vouchers: { to: '/catalog/vouchers', label: 'Vouchers', icon: <Ticket />, end: false, key: 'u', needs: 'canViewCatalog' },
    currencies: { to: '/catalog/currencies', label: 'Currencies', icon: <Coins />, end: false, needs: 'canViewContent', words: 'credits duckets diamonds activity points silver emeralds seasonal purse wallet content' },
    recycler: { to: '/catalog/recycler', label: 'Recycler', icon: <Recycle />, end: false, needs: 'canViewCatalog', words: 'ecotron prizes levels odds' },
    songs: { to: '/catalog/songs', label: 'Songs', icon: <Disc3 />, end: false, needs: 'canViewCatalog' },

    achievements: { to: '/rewards/achievements', label: 'Achievements', icon: <Trophy />, end: false, key: 't', needs: 'canViewContent', words: 'levels score requirements retire season content' },
    badges: { to: '/rewards/badges', label: 'Badges', icon: <Medal />, end: false, needs: 'canViewContent', words: 'rarity holders give take codes content' },
    quests: { to: '/rewards/quests', label: 'Quests', icon: <Target />, end: false, needs: 'canViewContent', words: 'campaigns seasonal content' },
    dailyTasks: { to: '/rewards/daily-tasks', label: 'Daily tasks', icon: <ListTodo />, end: false, needs: 'canViewContent', words: 'explore find bonus content' },
    rewardTracks: { to: '/rewards/tracks', label: 'Reward tracks', icon: <Milestone />, end: false, key: 'w', needs: 'canManageRewardTracks', words: 'progression menu tasks prizes premium' },
    giftCalendars: { to: '/rewards/calendars', label: 'Gift calendars', icon: <CalendarDays />, end: false, needs: 'canManageCampaigns', words: 'campaign calendar advent days doors' },
    onlineRewards: { to: '/rewards/online', label: 'Online rewards', icon: <Timer />, end: false, needs: 'canViewSettings', words: 'time online paid credits duckets idle' },

    hotelView: { to: '/hotel-view', label: 'Hotel view', icon: <Landmark />, end: false, key: 'v', needs: 'canViewGamedata' },
    notices: { to: '/notices', label: 'Notices', icon: <BellRing />, end: false, needs: 'canViewGamedata' },
    studio: { to: '/appearance/studio', label: 'Theme studio', icon: <SwatchBook />, end: false, needs: 'canViewPlugins', words: 'design windows templates keys skins sprites overlays nine-slice theme sheet pictures replace upload set sync elements style properties colours colors fonts frame art purse catalogue position loading screen inspector changes undo' },
    themes: { to: '/appearance/themes', label: 'Themes', icon: <Palette />, end: false, key: 'z', needs: 'canViewPlugins', words: 'look design styles extends habbo theme.json template patches modifications ops applied unmatched ineffective outdated client update broken missing elements' },
    images: { to: '/appearance/images', label: 'Theme images', tab: 'Images', icon: <ImageIcon />, end: false, needs: 'canViewPlugins', words: 'upload art icons pictures styles folder' },
    appearanceTexts: { to: '/appearance/texts', label: 'Theme texts', tab: 'Texts', icon: <Type />, end: false, needs: 'canViewGamedata', words: 'captions labels shown text window phrases' },
    chatBubbles: { to: '/appearance/chat-bubbles', label: 'Chat bubbles', icon: <MessageCircle />, end: false, needs: 'canViewContent', words: 'chat styles speech bubbles chatstyles club staff art reg points' },

    import: { to: '/import', label: 'Import', icon: <Download />, end: false, needs: [ 'canViewGamedata', 'canViewCatalog', 'canViewContent', 'canImportRooms', 'canManageRewardTracks' ], words: 'upload install drop file pack zip furniture clothing effect pet chat bubble badge picture sound nitro swf hab room copy build json qx script habbo catalog reward track capture' },
    packs: { to: '/packs', label: 'Packs', icon: <Package />, end: false, needs: 'canViewContent', words: 'content pack install import zip export share make update rooms catalog pages achievements' },
    updates: { to: '/gamedata/updates', label: 'Sync & publish', icon: <ArrowDownUp />, end: false, key: 'g', needs: 'canViewGamedata', words: 'habbo updates sync take in download client files checks broken assets sources history' },
    // A tab of the page before it, here so the search offers it by name; so is the media library.
    publish: { to: '/gamedata/updates/publish', label: 'Publish', icon: <Send />, end: false, key: 'n', needs: 'canViewGamedata', words: 'targets upload send cdn ftp sftp unpublished pending' },
    library: { to: '/gamedata/library', label: 'Library', icon: <Armchair />, end: false, key: 'f', needs: 'canViewGamedata', words: 'furniture definitions furnidata logic bundles clothing figures effects pets palettes breeds pet speech lines hand items vending badges' },
    media: { to: '/gamedata/library/media', label: 'Media library', icon: <Images />, end: false, needs: 'canViewGamedata', words: 'images pictures upload picker web_promo c_images icons assets photos' },
    texts: { to: '/gamedata/products', also: [ '/gamedata/texts', '/gamedata/variables' ], label: 'Texts & variables', icon: <Languages />, end: false, key: 'x', needs: 'canViewGamedata', words: 'product data external texts variables' },

    permissions: { to: '/permissions/groups', label: 'Permissions', tab: 'Groups', icon: <KeyRound />, end: false, key: 'k', needs: 'canViewPermissions', words: 'ranks roles groups nodes weight' },
    permissionPlayers: { to: '/permissions/players', label: 'Player permissions', tab: 'Players', icon: <UserRoundCog />, end: false, needs: 'canViewPermissions' },
    permissionHolders: { to: '/permissions/search', label: 'Who has a node', icon: <UserRoundSearch />, end: false, needs: 'canViewPermissions', words: 'permission holders search' },
    permissionNodes: { to: '/permissions/nodes', label: 'Permission nodes', tab: 'Nodes', icon: <ListTree />, end: false, needs: 'canViewPermissions', words: 'meta keys' },
    staff: { to: '/staff', label: 'Staff passkeys', icon: <ShieldCheck />, end: false, key: 's', needs: 'canResetPasskeys' },
    approvals: { to: '/approvals', label: 'Approvals', icon: <Stamp />, end: false, needs: 'canViewApprovals', words: 'approve deny pending assistant agent mcp ai refund' },

    settings: { to: '/settings', label: 'Settings', icon: <SlidersHorizontal />, end: false, key: 'e', needs: 'canViewSettings' },
    client: { to: '/client', label: 'Client', icon: <MonitorUp />, end: false, needs: 'canViewSettings', words: 'release deploy publish build git repository branch github gitlab token commit push auto deploy target folder ftp sftp packet ids shuffle revision encryption key roll back' },
    hotelUpdates: { to: '/updates', label: 'Updates', icon: <CloudDownload />, end: false, needs: 'canUpdateServer', words: 'update upgrade version deploy automatic server panel website release restart new commits' },
    database: { to: '/database', label: 'Database', icon: <DatabaseBackup />, end: false, needs: 'canBackupDatabase', words: 'backup sql dump export download tables mysql' },
    plugins: { to: '/plugins', label: 'Plugins', icon: <Plug />, end: true, key: 'i', needs: 'canViewPlugins' },
    pluginSchedule: { to: '/plugins/schedule', label: 'Plugin schedule', tab: 'Schedule', icon: <CalendarClock />, end: false, needs: 'canViewPlugins', words: 'scheduled tasks run now' },
    pluginAi: { to: '/plugins/ai', label: 'Plugin AI', tab: 'AI', icon: <MessagesSquare />, end: false, needs: 'canViewPlugins', words: 'providers models usage' },
    console: { to: '/console', label: 'Console', icon: <SquareTerminal />, end: false, key: 'o' },
    account: { to: '/account', label: 'Account', icon: <UserRound />, end: false, key: 'a' },
} satisfies Record<string, NavItem>;

type PageName = keyof typeof PAGES;

/**
 * A place in the navigation: one entry that holds one page or several alike, whose header shows
 * them as tabs (`usePlace`). It goes to the first of them the viewer may open, and shows only when
 * there is one.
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

/**
 * The sidebar, from what staff open most to what they set up once: the hotel at a glance, the
 * people in it and their rooms, what they buy and earn, how it looks, the files behind it, who may
 * do what, and the server. Each page but the account is in exactly one place.
 */
const SECTIONS: NavSection[] = [
    { label: null, entries: [ { label: 'Overview', icon: <Gauge />, pages: [ 'dashboard', 'performance', 'clientHealth', 'usage' ], hint: 'The hotel now, how the server and the clients run, and what players use' } ] },
    {
        label: 'Community',
        entries: [
            { label: 'Players', icon: <Users />, pages: [ 'players' ], hint: 'Find a player, act on them' },
            { label: 'Moderation', icon: <Flag />, pages: [ 'reports', 'wordFilter' ], hint: 'Calls for help players send, and the word filter' },
            // What players did first, then what staff did.
            { label: 'Logs', icon: <ScrollText />, pages: [ 'chatlog', 'messages', 'roomVisits', 'currencyLog', 'sanctions', 'commandLog', 'permissionLog' ], hint: 'Chat in rooms, private messages, room visits, wallet changes, bans and cautions, commands run, permission changes' },
            { label: 'Rooms', icon: <House />, pages: [ 'rooms', 'navigator', 'publicRooms', 'roomModels', 'roomPolls' ], hint: 'Rooms, who is in them and their settings, the navigator that lists them, the models they are built on, and their polls' },
            { label: 'Groups', icon: <Shield />, pages: [ 'groups', 'badgeParts' ], hint: 'Groups, their members, and badge parts' },
        ],
    },
    {
        label: 'Economy',
        entries: [
            { label: 'Catalog', icon: <Store />, pages: [ 'catalog', 'catalogImages', 'catalogAudit', 'catalogBackups', 'discounts', 'vouchers', 'currencies', 'recycler', 'songs' ], hint: 'Pages, offers and prices, bundle discounts, vouchers, the currencies players pay with, recycler prizes and songs' },
            { label: 'Rewards', icon: <Gift />, pages: [ 'achievements', 'badges', 'quests', 'dailyTasks', 'rewardTracks', 'giftCalendars', 'onlineRewards' ], hint: 'What players earn: achievements, badges, quests, daily tasks, reward tracks, gift calendars and currency for time online' },
        ],
    },
    {
        // Everything a designer changes, in one place: the themes with the studio first, then the list of them and the raw editors, as tabs.
        label: 'Appearance',
        entries: [
            { label: 'Hotel view', icon: <Landmark />, pages: [ 'hotelView' ], hint: 'The reception players land in' },
            { label: 'Notices', icon: <BellRing />, pages: [ 'notices' ], hint: 'The new feature notices under the purse: words, look, links and order' },
            { label: 'Themes', icon: <Palette />, pages: [ 'studio', 'themes', 'images', 'appearanceTexts' ], hint: 'The theme studio (windows and skins), every theme with who gets it and its patches, and its images and texts' },
            { label: 'Chat bubbles', icon: <MessageCircle />, pages: [ 'chatBubbles' ], hint: 'The bubbles players speak in, drawn as the game draws them' },
        ],
    },
    {
        label: 'Gamedata',
        entries: [
            { label: 'Import & packs', icon: <Download />, pages: [ 'import', 'packs' ], hint: 'Bring anything in: packs, furniture, clothing, chat bubbles, badges, pictures, sounds, rooms and captures; the packs installed, and making one of the hotel\'s own' },
            // Both steps from Habbo to players in one place: taking in puts it on this server, and only publishing sends it to players' clients.
            { label: 'Sync & publish', icon: <ArrowDownUp />, pages: [ 'updates', 'publish' ], hint: 'Take in what Habbo has, then publish it to where players\' clients load it', counter: 'publish' },
            { label: 'Library', icon: <Armchair />, pages: [ 'library', 'media' ], hint: 'Furniture, clothing, effects, pets, hand items, badges, and every other image the hotel shows' },
            { label: 'Texts & variables', icon: <Languages />, pages: [ 'texts' ], hint: 'Product data, external texts and variables' },
        ],
    },
    {
        label: 'Staff',
        entries: [
            { label: 'Access', icon: <KeyRound />, pages: [ 'permissions', 'permissionPlayers', 'permissionHolders', 'permissionNodes', 'staff' ], hint: 'Groups, nodes and staff passkeys' },
            { label: 'Approvals', icon: <Stamp />, pages: [ 'approvals' ], hint: 'What assistants, agents and plugins asked to do, waiting for a yes', counter: 'approvals' },
        ],
    },
    {
        label: 'Server',
        entries: [
            { label: 'Settings', icon: <SlidersHorizontal />, pages: [ 'settings' ], hint: 'How the server is set up' },
            { label: 'Client', icon: <MonitorUp />, pages: [ 'client' ], hint: 'The client players load: building it from its git repository, and where it is published' },
            { label: 'Updates', icon: <CloudDownload />, pages: [ 'hotelUpdates' ], hint: 'Newer versions of the hotel: what they bring, putting them live, and whether that goes by itself' },
            { label: 'Database', icon: <DatabaseBackup />, pages: [ 'database' ], hint: 'Back up tables and download them as SQL' },
            { label: 'Plugins', icon: <Plug />, pages: [ 'plugins', 'pluginSchedule', 'pluginAi' ], hint: 'What the server loaded, turning it off or on, its scheduled tasks and AI' },
            { label: 'Console', icon: <SquareTerminal />, pages: [ 'console' ], hint: 'Run the hotel\'s commands' },
        ],
    },
];

/** Whether a path is a page's or under it. */
const isAt = (pathname: string, page: NavItem) =>
    [ page.to, ...(page.also ?? []) ].some(to => (page.end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)));

const allowed = (me: MeResponse | undefined, page: NavItem) => !page.needs || [ page.needs ].flat().some(need => !!me?.[need]);

/** The pages a place holds that the viewer may open, in its order. */
const shownPages = (entry: NavEntry, me: MeResponse | undefined) => entry.pages.map((name): NavItem => PAGES[name]).filter(page => allowed(me, page));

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
                    const shown = shownPages(entry, me);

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

/** The page open now, the deepest that holds the path (Room models, not Rooms). */
const pageAt = (pathname: string) =>
    (Object.values(PAGES) as NavItem[])
        .filter(page => isAt(pathname, page))
        .sort((a, b) => b.to.length - a.to.length)[0];

/** Whether an entry holds a page. */
const holds = (entry: NavEntry, page: NavItem | undefined) => entry.pages.some(name => PAGES[name] === page);

/** Whether an entry holds the page open now. */
export const useIsActive = () => {
    const { pathname } = useLocation();
    const page = pageAt(pathname);

    return (entry: NavEntry) => (entry.path ? pathname.startsWith(entry.path) : holds(entry, page));
};

/**
 * The place the page open now is in, for its header (`<PageHeader {...usePlace()} />`): the place's
 * name as the sidebar has it, and the pages it holds as tabs, each a link, the one open now chosen.
 * Only the pages the viewer may open; no tabs when that is one page named as its place is (Players).
 */
export const usePlace = (): { title: string; tabs?: { items: TabItem[]; value: string } } => {
    const { data: me } = useMe();
    const { pathname } = useLocation();
    const page = pageAt(pathname);
    const entry = SECTIONS.flatMap(section => section.entries).find(each => holds(each, page));

    if (!page || !entry)
        return { title: page?.label ?? '' };

    const items = shownPages(entry, me).map(each => ({ value: each.to, label: each.tab ?? each.label, to: each.to }));

    return { title: entry.label, tabs: items.some(item => item.label !== entry.label) ? { items, value: page.to } : undefined };
};
