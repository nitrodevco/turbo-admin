import { ChevronDown } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { LogBox } from '#/components/LogBox';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

/** A log under a line that opens and closes it. What is in it isn't there until it is open. */
export const LogFold = ({ lines, startOpen = false, children }: { lines?: number; startOpen?: boolean; children: ReactNode }) => {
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
                {open ? 'Hide the log' : lines === undefined ? 'Show the log' : `Show the log (${plural(lines, 'line')})`}
            </button>
            {open && <div className="mt-1.5">{children}</div>}
        </div>
    );
};

/** The log of a job or a service, folded. */
export const FoldedLog = ({ log, running, startOpen = false }: { log: string[]; running: boolean; startOpen?: boolean }) => (
    <LogFold lines={log.length} startOpen={startOpen}>
        <LogBox text={log.join('\n')} running={running} />
    </LogFold>
);
