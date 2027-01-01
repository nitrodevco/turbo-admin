/** The targets a release goes to, by name. */
export const targetsOf = ({ targets }: { targets: readonly { name: string }[] }): string => targets.map(x => x.name).join(', ');

const SHORT_COMMIT = 12;

/** A commit as its build is named. */
export const shortCommit = (commit: string): string => commit.slice(0, SHORT_COMMIT);

/** A commit as a release built from it shows it. */
export interface BuiltCommit {
    name: string;
    title: string;
}

/** The commits to choose from, by the name a build of each has. `wanted` is among them also where it is older than those listed. */
export const commitChoices = (commits: readonly { hash: string; title: string; committedAt: string }[], wanted: BuiltCommit | null): (BuiltCommit & { committedAt: string | null })[] => {
    const choices = commits.map(({ hash, title, committedAt }) => ({ name: shortCommit(hash), title, committedAt }));

    return wanted && !choices.some(x => x.name === wanted.name) ? [ { ...wanted, committedAt: null }, ...choices ] : choices;
};

/**
 * Whether a release can be made again from its commit, which takes the branch the server builds
 * from now. The live one needs no building.
 */
export const canBuildAgain = (release: { live: boolean; branch: string | null }, repository: { branch: string } | null): boolean =>
    !release.live && repository !== null && release.branch === repository.branch;

/** Whether the repository's newest commit is what players load. */
export const deployedOf = ({ repository, releases }: { repository: { headCommit: string | null } | null; releases: readonly { live: boolean; source: string; build: string }[] }): boolean =>
    !!repository?.headCommit && releases.some(x => x.live && x.source === 'repository' && x.build === shortCommit(repository.headCommit ?? ''));
