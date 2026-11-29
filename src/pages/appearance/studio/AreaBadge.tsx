import { Armchair, Backpack, Building2, Flag, Gamepad2, Hourglass, LayoutGrid, LifeBuoy, type LucideIcon, MessageCircle, Monitor, Shapes, ShoppingBag, Sparkles, Users, Wallet, Zap } from 'lucide-react';

import { cx } from '#/lib/cx';

import { OWN_WINDOWS_AREA } from './dataWindows';
import { HUD_WINDOW } from './windows';

/** Each area's badge, as nitro-studio badges a template library: an icon in a colour of its own (none of them the accent's blue, which is for what can be pressed). */
const AREA_LOOKS: Record<string, { icon: LucideIcon; tone: string }> = {
    [OWN_WINDOWS_AREA]: { icon: Sparkles, tone: 'bg-emerald-600' },
    Catalogue: { icon: ShoppingBag, tone: 'bg-amber-500' },
    Navigator: { icon: LayoutGrid, tone: 'bg-teal-600' },
    Inventory: { icon: Backpack, tone: 'bg-lime-600' },
    'Toolbar & purse': { icon: Wallet, tone: 'bg-orange-500' },
    Room: { icon: Armchair, tone: 'bg-violet-500' },
    Chat: { icon: MessageCircle, tone: 'bg-fuchsia-500' },
    'Friends & messenger': { icon: Users, tone: 'bg-green-600' },
    Groups: { icon: Flag, tone: 'bg-red-500' },
    Wired: { icon: Zap, tone: 'bg-yellow-600' },
    'Help & moderation': { icon: LifeBuoy, tone: 'bg-rose-500' },
    Games: { icon: Gamepad2, tone: 'bg-purple-500' },
    'Hotel view': { icon: Building2, tone: 'bg-stone-500' },
    'Loading screen': { icon: Hourglass, tone: 'bg-zinc-500' },
};

const OTHER = { icon: Shapes, tone: 'bg-slate-500' };

/** A window's area as a badge; the room screen its own, a screen's. */
export const AreaBadge = ({ area, window, large }: { area: string; window?: string; large?: boolean }) => {
    const { icon: Icon, tone } = window === HUD_WINDOW ? { icon: Monitor, tone: 'bg-violet-500' } : AREA_LOOKS[area] ?? OTHER;

    return (
        <span aria-hidden className={cx('grid shrink-0 place-items-center text-white shadow-sm', tone, large ? 'size-8 rounded-lg [&_svg]:size-4' : 'size-5 rounded-md [&_svg]:size-3')}>
            <Icon />
        </span>
    );
};
