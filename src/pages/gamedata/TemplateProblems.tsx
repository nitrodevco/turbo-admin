import { useHabboClientBuild } from '#/api/bundles';
import { Panel } from '#/components/ui';
import { plural } from '#/lib/plural';

/**
 * What the last build of the window templates from Habbo's HTML client could not pack as the
 * client wants it: a bitmap no library has, a layout the client would refuse. Beside the other
 * checks, as these are found the same way; nothing when there are none.
 */
export const TemplateProblems = () => {
    const { data: build } = useHabboClientBuild();

    if (!build || build.problems.length === 0)
        return null;

    return (
        <Panel
            title="Window template problems"
            description={`${plural(build.problems.length, 'problem')} in the templates built from Habbo's HTML client${build.version ? ` ${build.version}` : ''}: a bitmap no library has, or a layout the client would refuse.`}
        >
            <ul className="max-h-96 divide-y divide-line overflow-y-auto font-mono text-xs">
                {build.problems.map(x => <li key={x} className="px-4 py-2 break-all">{x}</li>)}
            </ul>
        </Panel>
    );
};
