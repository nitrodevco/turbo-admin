import { useEffect, useRef } from 'react';

/**
 * A log in the mono face, newest at the bottom. While what writes it runs it follows the newest
 * line, unless the reader has scrolled up to read an older one.
 */
export const LogBox = ({ text, running }: { text: string; running: boolean }) => {
    const box = useRef<HTMLPreElement>(null);
    const following = useRef(true);

    useEffect(() => {
        const element = box.current;

        if (element && running && following.current)
            element.scrollTop = element.scrollHeight;
    }, [ text, running ]);

    return (
        <pre
            ref={box}
            onScroll={(event) => {
                const element = event.currentTarget;

                following.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
            }}
            className="max-h-72 overflow-auto rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap text-muted"
        >
            {text || 'Nothing logged yet.'}
        </pre>
    );
};
