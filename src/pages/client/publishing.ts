/** What of the client page's data says where new packet ids can go. */
interface Publishes {
    releases: readonly { live: boolean }[];
    targets: readonly unknown[];
    hookConfigured: boolean;
}

/**
 * How shuffled ids reach players' clients: the hotel publishes its live release again
 * (`targets`), has a client built somewhere else (`hook`), or neither, and somebody publishes
 * a client that has them.
 */
export const publishingOf = ({ releases, targets, hookConfigured }: Publishes): 'targets' | 'hook' | 'none' =>
    targets.length > 0 && releases.some(x => x.live) ? 'targets' : hookConfigured ? 'hook' : 'none';
