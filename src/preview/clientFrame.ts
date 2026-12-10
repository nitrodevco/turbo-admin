import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useClientAssets } from '#/api/assets';
import { createStore, type Store, useStore } from '#/lib/store';

import { DESIGN_DESKTOP } from './designDesktop';

/** The `type` every message to and from the client's preview host carries. */
const MESSAGE_TYPE = 'nitro-preview';

/**
 * The windows of the preview host the panel draws in (`PreviewHostView`'s `window`). The host
 * shows each kind beside the others and takes none of them away, so each kind has a client of its
 * own: a track's window would stay open over a window being designed.
 */
export type ClientWindow = 'design' | 'rewardtrack';

/** What is said to a client let go of, so it stops what only the preview that held it asked for. */
const LET_GO: Record<ClientWindow, Record<string, unknown>[]> = {
    design: [ { boxes: false }, { highlight: null } ],
    rewardtrack: [],
};

interface HostState {
    /** The client has said `ready`: it reads what it is sent. */
    ready: boolean;
    /** What it said with it (`states`: the named states it draws windows in). */
    states: unknown;
}

const WAITING: HostState = { ready: false, states: undefined };

/** One client in a frame: the frame, and what it has said of itself. */
interface HostFrame {
    kind: ClientWindow;
    url: string;
    origin: string;
    element: HTMLIFrameElement;
    state: Store<HostState>;
    /** Where it waits between previews; none for one made for a single preview. */
    park: HTMLDivElement | null;
    held: boolean;
    listener: ((data: unknown) => void) | null;
}

/** The client kept for each kind, once one was asked for: loaded once, and handed from preview to preview. */
const kept = new Map<ClientWindow, HostFrame>();

/** Every frame on the page, kept or not: what a message is matched against. */
const frames = new Set<HostFrame>();

const none = createStore<HostState>(WAITING);

let listening = false;

const onMessage = (event: MessageEvent<unknown>) => {
    const data = event.data as { type?: unknown; event?: unknown; states?: unknown } | null;

    if ((typeof data !== 'object') || (data === null) || (data.type !== MESSAGE_TYPE)) return;

    for (const frame of frames) {
        if ((event.origin !== frame.origin) || (event.source !== frame.element.contentWindow)) continue;

        if (data.event === 'ready') {
            frame.state.set({ ready: true, states: data.states });
            rest(frame);
        }

        frame.listener?.(data);

        return;
    }
};

const post = (frame: HostFrame, message: Record<string, unknown>) => {
    const target = frame.element.contentWindow;

    if (!target) return false;

    target.postMessage({ type: MESSAGE_TYPE, window: frame.kind, ...message }, frame.origin);

    return true;
};

/**
 * A waiting client is drawn, unseen, until it is ready - a frame the browser sees as hidden stops
 * drawing, and a client that is not drawing does not get ready - and then not drawn at all, so it
 * costs nothing while no preview shows it.
 */
const rest = (frame: HostFrame) => {
    if (frame.park) frame.park.style.display = (frame.state.get().ready && (frame.element.parentElement === frame.park)) ? 'none' : '';
};

/**
 * The frame put in `parent` as it is, the client in it still running (`moveBefore`); in a browser
 * without it a frame moved is a frame loaded again, and the client is waited for once more.
 */
const move = (frame: HostFrame, parent: HTMLElement) => {
    const { element } = frame;

    if (element.parentElement === parent) return;

    const moved = element.isConnected && parent.isConnected && ('moveBefore' in parent);

    if (moved) {
        try {
            (parent as HTMLElement & { moveBefore: (node: Node, before: Node | null) => void }).moveBefore(element, null);
        } catch {
            parent.appendChild(element);
            frame.state.set(WAITING);
        }
    } else {
        if (element.isConnected) frame.state.set(WAITING);

        parent.appendChild(element);
    }

    rest(frame);
};

const make = (kind: ClientWindow, url: string, keep: boolean): HostFrame => {
    const element = document.createElement('iframe');

    element.src = url;
    element.className = 'block h-full w-full border-0';

    let park: HTMLDivElement | null = null;

    if (keep) {
        park = document.createElement('div');
        park.inert = true;
        park.dataset.clientPark = kind;
        // On the page, under it: the browser draws it, and nothing shows or is pressed.
        Object.assign(park.style, { position: 'fixed', left: '0', top: '0', width: `${DESIGN_DESKTOP.width}px`, height: `${DESIGN_DESKTOP.height}px`, opacity: '0', pointerEvents: 'none', zIndex: '-1' });
        document.body.appendChild(park);
    }

    const frame: HostFrame = { kind, url, origin: new URL(url).origin, element, state: createStore(WAITING), park, held: false, listener: null };

    frames.add(frame);

    if (!listening) {
        listening = true;
        window.addEventListener('message', onMessage);
    }

    return frame;
};

const drop = (frame: HostFrame) => {
    frames.delete(frame);
    frame.element.remove();
    frame.park?.remove();
};

/** The kept client of a kind at an address, made (and its loading begun) when there is none; null while another address's is held. */
const keptFor = (kind: ClientWindow, url: string) => {
    const has = kept.get(kind);

    if (has && (has.url === url)) return has;

    // The address changed (a new client deployed): the old one is let go, once no preview holds it.
    if (has?.held) return null;

    if (has) drop(has);

    const frame = make(kind, url, true);

    kept.set(kind, frame);
    move(frame, frame.park!);

    return frame;
};

/** The client a preview draws in: the kept one of its kind, or one of its own while another preview holds that. */
const claim = (kind: ClientWindow, url: string) => {
    const shared = keptFor(kind, url);
    const frame = (shared && !shared.held) ? shared : make(kind, url, false);

    frame.held = true;

    return frame;
};

const release = (frame: HostFrame) => {
    frame.listener = null;
    frame.held = false;

    if (!frame.park) {
        drop(frame);

        return;
    }

    for (const message of LET_GO[frame.kind]) post(frame, message);

    move(frame, frame.park);
};

/**
 * The client of a kind loaded ahead of the preview that will draw in it: a page that leads to one
 * asks as it opens, so the client is there by the time a window is picked. Kept for the session
 * from then on.
 */
export const useWarmClient = (kind: ClientWindow) => {
    const url = useClientAssets()?.preview || null;

    useEffect(() => {
        if (url) keptFor(kind, url);
    }, [ kind, url ]);
};

/**
 * A client's preview host for a preview to draw in: the one kept for its kind - loaded once a
 * session and handed from preview to preview and page to page, so only the first waits for the
 * client - put in the element `slot` is given to (sized by the preview; the frame fills it) for
 * as long as the preview is on the page. Two previews of a kind at once (one in a dialog over
 * another) cannot share one client: the second has its own, loaded for it and gone with it.
 *
 * `ready` is whether the client reads what it is sent yet, `states` what it said as it got ready,
 * `post` sends it a message of this kind (false: no client to send to) and `onMessage` hears what
 * it says back, `ready` aside.
 */
export const useClientFrame = <M extends { event: string }>(kind: ClientWindow, url: string | null, title: string, onMessage: (data: M) => void) => {
    const slot = useRef<HTMLDivElement>(null);
    const [ held ] = useState(() => createStore<HostFrame | null>(null));
    const frame = useStore(held);
    const hears = useRef(onMessage);

    useEffect(() => {
        hears.current = onMessage;
    });

    // Before the page is painted, and taken back before the slot leaves the page: a frame off the page loses its client.
    useLayoutEffect(() => {
        const parent = slot.current;

        if (!url || !parent) return;

        const claimed = claim(kind, url);

        claimed.element.title = title;
        claimed.listener = (data) => {
            if ((data as M).event !== 'ready') hears.current(data as M);
        };
        move(claimed, parent);
        held.set(claimed);

        return () => {
            held.set(null);
            release(claimed);
        };
    }, [ kind, url, title, held ]);

    const { ready, states } = useStore(frame?.state ?? none);
    const send = useCallback((message: Record<string, unknown>) => !!frame && post(frame, message), [ frame ]);

    return { slot, ready, states, post: send };
};
