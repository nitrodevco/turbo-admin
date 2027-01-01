import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

/**
 * A log in the mono face, newest at the bottom. While what writes it runs it follows the newest
 * line, unless the reader has scrolled up to read an older one.
 */
const Log = ({ log, running }: { log: string[]; running: boolean }) => {
    const box = useRef<HTMLPreElement>(null);
    const following = useRef(true);

    useEffect(() => {
        const element = box.current;

        if (element && running && following.current)
            element.scrollTop = element.scrollHeight;
    }, [ log, running ]);

    return (
        <pre
            ref={box}
            onScroll={(event) => {
                const element = event.currentTarget;

                following.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
            }}
            className="max-h-72 overflow-auto rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap text-muted"
        >
            {log.length > 0 ? log.join('\n') : 'Nothing logged yet.'}
        </pre>
    );
};

/** The log of a job or a service, under a line that opens and closes it. */
export const FoldedLog = ({ log, running, startOpen = false }: { log: string[]; running: boolean; startOpen?: boolean }) => {
    const [ open, setOpen ] = useState(startOpen);

    return (
        <div>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(now => !now)}
                className="-mx-1 inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted hover:text-ink"
            >
                <ChevronDown className={cx('size-3.5 transition-transform', !open && '-rotate-90')} />
                {open ? 'Hide the log' : `Show the log (${plural(log.length, 'line')})`}
            </button>
            {open && <div className="mt-1.5"><Log log={log} running={running} /></div>}
        </div>
    );
};
