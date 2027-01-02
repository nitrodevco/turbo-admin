import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { matchRoutes, StaticRouter } from 'react-router';
import { createServer } from 'vite';
import viteConfig from '../vite.config.ts';

const ROOT = `${import.meta.dirname}/..`;

// The list is JSX (its icons), which Node does not read by itself. Only the config's `#` is taken:
// its plugins would have Vite rebuild the cache a running `yarn dev` serves from.
const vite = await createServer({
    configFile: false,
    root: ROOT,
    resolve: viteConfig.resolve,
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
});
const { useNav, usePages, usePlace } = await vite.ssrLoadModule('/src/layout/nav.tsx');

after(() => vite.close());

/** Someone allowed everything, whatever a page comes to ask for. */
const ALL = new Proxy({}, { get: () => true });

/** What the panel shows someone at an address: the sidebar's entries, every page they may open, and the open page's place. */
const at = (path, me) => {
    const client = new QueryClient();
    let seen;

    const Probe = () => {
        seen = { entries: useNav().flatMap(section => section.entries), pages: usePages(), place: usePlace() };

        return null;
    };

    client.setQueryData(['me'], me);
    renderToString(createElement(QueryClientProvider, { client }, createElement(StaticRouter, { location: path }, createElement(Probe))));

    return seen;
};

/** Each place of someone's sidebar, with the tabs its first page has. */
const sidebar = me => Object.fromEntries(at('/', me).entries.map(entry => [entry.label, (at(entry.to, me).place.tabs?.items ?? []).map(tab => tab.label)]));

test('every page but the account is in the sidebar once', () => {
    const { entries, pages } = at('/', ALL);
    const placed = entries.flatMap(entry => entry.shown).map(page => page.to);

    assert.deepEqual(placed.toSorted(), pages.map(page => page.to).filter(to => to !== '/account').toSorted());
});

test('every page has a route, and none is the one that leads back to the overview', async () => {
    const app = await readFile(`${ROOT}/src/App.tsx`, 'utf8');
    const routes = [{ path: '/' }, ...[...app.matchAll(/<Route path="([^"]+)"/g)].map(([, path]) => ({ path }))];

    for (const { to } of at('/', ALL).pages)
        assert.notEqual(matchRoutes(routes, to)?.at(-1).route.path, '*', to);
});

test('each letter after g goes to one page', () => {
    const keys = at('/', ALL).pages.flatMap(page => page.key ?? []);

    assert.deepEqual(keys.filter((key, index) => keys.indexOf(key) !== index), []);
});

test('a page is headed by its place, with the place\'s tabs and its own chosen', () => {
    for (const entry of at('/', ALL).entries)
        for (const page of entry.shown) {
            const { title, tabs } = at(page.to, ALL).place;

            assert.equal(title, entry.label, page.to);

            if (entry.shown.length > 1) {
                assert.deepEqual(tabs.items.map(tab => tab.to), entry.shown.map(each => each.to), page.to);
                assert.equal(tabs.value, page.to);
            }
        }
});

test('a page under a tab keeps that tab, not the one its address starts like', () => {
    for (const [path, title, tab] of [
        ['/rooms/5/furniture', 'Rooms', '/rooms'],
        ['/rooms/models', 'Rooms', '/rooms/models'],
        ['/catalog/audit/duplicates', 'Catalog', '/catalog/audit/missing'],
        ['/rewards/tracks/introduction/tasks', 'Rewards', '/rewards/tracks'],
        ['/permissions/groups/admin', 'Access', '/permissions/groups'],
        ['/packs/make', 'Import & packs', '/packs'],
    ]) {
        const { place } = at(path, ALL);

        assert.equal(place.title, title, path);
        assert.equal(place.tabs.value, tab, path);
    }
});

test('someone sees the places they may open something in, each on the first tab they may open', () => {
    const own = { Overview: [], Console: [] };

    assert.deepEqual(sidebar({}), { ...own, Overview: ['Overview', 'Performance'] });
    assert.deepEqual(sidebar({ canViewSettings: true }), {
        ...own,
        Overview: ['Overview', 'Performance'],
        Catalog: ['Discounts'],
        Rewards: ['Online rewards'],
        Settings: [],
        Client: [],
    });
    assert.deepEqual(sidebar({ canManageCampaigns: true }), { ...own, Overview: ['Overview', 'Performance'], Rewards: ['Gift calendars'] });
    assert.equal(at('/', { canViewContent: true }).entries.find(entry => entry.label === 'Rooms').to, '/rooms/navigator');
});
