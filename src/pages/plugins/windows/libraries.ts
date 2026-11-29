import { AppWindow, Armchair, Backpack, Bell, Compass, Flag, Gamepad2, Library, LifeBuoy, type LucideIcon, Map as MapIcon, MessageCircle, MessagesSquare, ShieldCheck, Shirt, ShoppingBag, Trophy, UserRound, Users, Wrench, Zap } from 'lucide-react';

/**
 * The client's template libraries - each one bundle it loads - as nitro-studio's template editor
 * names them: what each is for in the hotel, and a badge of its own colour (none of them the accent's
 * blue, which is for what can be pressed).
 */
const LIBRARY_LOOKS: Record<string, { icon: LucideIcon; tone: string; name: string; about: string }> = {
    'habbo-avatar-editor-com': { icon: Shirt, tone: 'bg-pink-500', name: 'Wardrobe', about: 'Changing your look' },
    'habbo-catalog-com': { icon: ShoppingBag, tone: 'bg-amber-500', name: 'Shop', about: 'The catalogue and buying things' },
    'habbo-communication-demo-com': { icon: MessagesSquare, tone: 'bg-stone-500', name: 'Login', about: 'Signing in' },
    'habbo-friend-bar-com': { icon: Users, tone: 'bg-emerald-500', name: 'Friends bar', about: 'The bar of friends at the bottom' },
    'habbo-friend-list-com': { icon: UserRound, tone: 'bg-teal-500', name: 'Friends list', about: 'Your friends and requests' },
    'habbo-games-com': { icon: Gamepad2, tone: 'bg-violet-500', name: 'Games', about: 'Game windows and scores' },
    'habbo-groups-com': { icon: Flag, tone: 'bg-red-500', name: 'Groups', about: 'Making and running groups' },
    'habbo-help-com': { icon: LifeBuoy, tone: 'bg-orange-500', name: 'Help', about: 'Help, tips and reporting' },
    'habbo-inventory-com': { icon: Backpack, tone: 'bg-lime-600', name: 'Inventory', about: 'Your furni, badges and pets' },
    'habbo-messenger-com': { icon: MessageCircle, tone: 'bg-green-600', name: 'Messenger', about: 'Chatting with friends' },
    'habbo-moderation-com': { icon: ShieldCheck, tone: 'bg-slate-500', name: 'Moderation', about: 'Tools for moderators' },
    'habbo-navigator-com': { icon: Compass, tone: 'bg-teal-600', name: 'Navigator', about: 'Finding rooms' },
    'habbo-new-navigator': { icon: MapIcon, tone: 'bg-emerald-600', name: 'New navigator', about: 'The newer room finder' },
    'habbo-notifications-com': { icon: Bell, tone: 'bg-yellow-500', name: 'Notifications', about: 'Pop-ups and alerts' },
    'habbo-quest-engine-com': { icon: Trophy, tone: 'bg-amber-600', name: 'Quests', about: 'Quests and achievements' },
    'habbo-room-ui-com': { icon: Armchair, tone: 'bg-fuchsia-500', name: 'In the room', about: 'Everything seen in a room' },
    'habbo-toolbar-com': { icon: Wrench, tone: 'bg-stone-600', name: 'Toolbar', about: 'The main toolbar' },
    'habbo-user-defined-room-events-com': { icon: Zap, tone: 'bg-purple-500', name: 'Wired', about: 'Building with wired' },
    'habbo-window-manager-com': { icon: AppWindow, tone: 'bg-rose-500', name: 'Everyday windows', about: 'Alerts, confirmations and shared window art' },
};

/** Where windows Nitro draws itself are listed: no library of the client's, a group of their own. */
export const NITRO_LIBRARY = 'nitro';

const NITRO_LOOK = { icon: AppWindow, tone: 'bg-zinc-600', name: 'Drawn by Nitro', about: 'Windows Nitro draws itself, with no template' };

/** A library as the list heads it: what it is in the hotel (`habbo-catalog-com` is the Shop), else its own name in words. */
export const libraryLabel = (library: string) => (library === NITRO_LIBRARY ? NITRO_LOOK.name : LIBRARY_LOOKS[library]?.name ?? library.replace(/^habbo-/, '').replace(/-com$/, '').replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase()));

export const libraryAbout = (library: string) => (library === NITRO_LIBRARY ? NITRO_LOOK.about : LIBRARY_LOOKS[library]?.about);

export const libraryLook = (library: string) => (library === NITRO_LIBRARY ? NITRO_LOOK : LIBRARY_LOOKS[library] ?? { icon: Library, tone: 'bg-zinc-500' });

/** A window's library: the part of its id before the slash, or Nitro's own for a window Nitro draws. */
export const libraryOf = (id: string, nitro: boolean) => (nitro ? NITRO_LIBRARY : id.split('/')[0] ?? id);
