import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesLine } from '../src/pages/gamedata/templateChanges.ts';

const of = (...changes) => changes.map(change => ({ change }));

test('a library says how many windows and files change, and how', () => {
    assert.equal(changesLine({ windows: of('changed'), entries: of('added', 'changed', 'added'), entriesChanged: 3 }), '1 window changed, 2 files added, 1 file changed');
    assert.equal(changesLine({ windows: of('removed', 'added', 'removed'), entries: [], entriesChanged: 0 }), '1 window added, 2 windows removed');
});

test('a library Habbo changed in nothing a template is made of changes nothing', () => {
    assert.equal(changesLine({ windows: [], entries: [], entriesChanged: 0 }), null);
});

test('files past the ones listed are counted, not guessed at', () => {
    assert.equal(changesLine({ windows: [], entries: of('added'), entriesChanged: 400 }), '400 files differ');
});
