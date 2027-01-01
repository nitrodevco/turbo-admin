/** The targets a release goes to, by name. */
export const targetsOf = ({ targets }: { targets: readonly { name: string }[] }): string => targets.map(x => x.name).join(', ');

const SHORT_COMMIT = 12;

/** A commit as its build is named. */
export const shortCommit = (commit: string): string => commit.slice(0, SHORT_COMMIT);

/** Whether the repository's newest commit is what players load. */
export const deployedOf = ({ repository, release }: { repository: { headCommit: string | null } | null; release: { source: string; build: string } | null }): boolean =>
    !!repository?.headCommit && release?.source === 'repository' && release.build === shortCommit(repository.headCommit);

/** Where browsers can find the imager when its web server is the client's: `/imager` beside it. Empty while no target says where it is. */
export const imagerAddressFor = ({ targets }: { targets: readonly { publicUrl: string }[] }): string => {
    const site = targets.find(x => x.publicUrl !== '')?.publicUrl;

    return site ? `${site.replace(/\/+$/, '')}/imager` : '';
};
