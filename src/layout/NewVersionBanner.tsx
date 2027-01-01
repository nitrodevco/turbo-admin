import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '#/components/ui';
import { entryOf, PANEL_VERSION_KEY } from '#/lib/panelVersion';

/** How often an open panel looks whether it is still the one the site has; it also does when its tab is opened again. */
const CHECK_MS = 5 * 60_000;

/** The script this tab was started with. */
const mine = entryOf(document.documentElement.innerHTML);

const latest = async () => {
    const response = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' });

    return response.ok ? entryOf(await response.text()) : null;
};

/**
 * The strip across the top of every page once an update has put another build of the panel live: this tab goes on as
 * the old one, which asks an updated server for what it may not know any more, until it is loaded again. That is left
 * to the reader, who may be in the middle of something.
 */
export const NewVersionBanner = () => {
    const queryClient = useQueryClient();
    const { data: theirs } = useQuery({
        queryKey: PANEL_VERSION_KEY,
        queryFn: latest,
        enabled: import.meta.env.PROD && mine !== null,
        refetchInterval: CHECK_MS,
    });

    // A page that is loaded when it is opened may be gone from the site by then.
    useEffect(() => {
        const look = () => void queryClient.invalidateQueries({ queryKey: PANEL_VERSION_KEY });

        window.addEventListener('vite:preloadError', look);

        return () => window.removeEventListener('vite:preloadError', look);
    }, [ queryClient ]);

    if (!theirs || theirs === mine)
        return null;

    return (
        <div role="status" className="z-40 border-b border-accent/40 bg-accent-soft lg:sticky lg:top-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
                <RefreshCw className="size-4 shrink-0 text-accent" aria-hidden />
                <p className="min-w-0 flex-[1_1_16rem] text-sm text-ink">
                    There is a new version of the panel.
                    <span className="text-muted"> Save what you are working on, then reload.</span>
                </p>
                <Button small onClick={() => window.location.reload()}>Reload</Button>
            </div>
        </div>
    );
};
