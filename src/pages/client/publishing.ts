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

/** The targets a release goes to, by name. */
export const targetsOf = ({ targets }: { targets: readonly { name: string }[] }): string => targets.map(x => x.name).join(', ');

const SHORT_COMMIT = 12;

/** A commit as its build is named. */
export const shortCommit = (commit: string): string => commit.slice(0, SHORT_COMMIT);

/** Whether the repository's newest commit is what players load. */
export const deployedOf = ({ repository, releases }: { repository: { headCommit: string | null } | null; releases: readonly { live: boolean; source: string; build: string }[] }): boolean =>
    !!repository?.headCommit && releases.some(x => x.live && x.source === 'repository' && x.build === shortCommit(repository.headCommit ?? ''));
