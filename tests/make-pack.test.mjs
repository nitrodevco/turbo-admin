import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyFor, matching, offeredOf, selectionsOf, ticked, treeOf } from '../src/pages/packs/makePack.ts';

const page = (key, parent = null, name = null) => ({ key, name, parent });

test('a page has every page under it, however deep, and one whose parent is not the hotel\'s own stands alone', () => {
    const tree = treeOf([page('rares', 'spring'), page('spring', 'furniture'), page('eggs', 'rares'), page('winter')]);

    assert.deepEqual(tree.map(x => [x.row.key, x.depth, x.under]), [
        ['spring', 0, ['rares', 'eggs']],
        ['rares', 1, ['eggs']],
        ['eggs', 2, []],
        ['winter', 0, []],
    ]);
});

test('pages that name each other as their parent are still listed, once', () => {
    assert.deepEqual(treeOf([page('a', 'b'), page('b', 'a'), page('c', 'c')]).map(x => x.row.key).sort(), ['a', 'b', 'c']);
});

test('ticking rows adds each once and unticking takes only those away', () => {
    assert.deepEqual(ticked(['a', 'b'], ['b', 'c'], true), ['a', 'b', 'c']);
    assert.deepEqual(ticked(['a', 'b', 'c'], ['b', 'c'], false), ['a']);
});

test('a section nothing is taken of is not asked for, and one taken whole has no keys', () => {
    assert.deepEqual(selectionsOf({ furniture: [], texts: null, rooms: ['12'] }), [
        { section: 'texts', keys: null },
        { section: 'rooms', keys: ['12'] },
    ]);
});

test('the sections most packs are made of come first, without those the staff member may not pack', () => {
    const section = (name, canExport = true) => ({ name, title: name, canInstall: true, canExport, listed: true });

    assert.deepEqual(
        offeredOf([section('currencies'), section('clothing'), section('furniture'), section('texts'), section('rooms', false)]).map(x => x.name),
        ['furniture', 'clothing', 'currencies', 'texts'],
    );
});

test('a row is found by words of its name or its key', () => {
    const rows = [page('floor:pack_throne', null, 'Ice throne'), page('floor:pack_chair', null, 'Ice chair')];

    assert.deepEqual(matching(rows, 'ICE thr').map(x => x.key), ['floor:pack_throne']);
    assert.deepEqual(matching(rows, 'floor chair').map(x => x.key), ['floor:pack_chair']);
    assert.equal(matching(rows, '  ').length, 2);
});

test('a pack\'s key comes from its name', () => {
    assert.equal(keyFor('  Été: Our Rooms! '), 'ete-our-rooms');
    assert.equal(keyFor('部屋'), '');
});
