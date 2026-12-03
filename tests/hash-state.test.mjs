import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashState } from '../src/pages/gamedata/hashState.ts';

test('a file Habbo hasn\'t been asked for is unchecked', () => {
    assert.equal(hashState(null, null), 'unchecked');
    assert.equal(hashState(undefined, 0), 'unchecked');
});

test('a version the hotel took in is taken in, whatever waits from it', () => {
    assert.equal(hashState({ importedAt: '2026-12-01T10:00:00Z' }, 0), 'taken');
    assert.equal(hashState({ importedAt: '2026-12-01T10:00:00Z' }, 3), 'taken');
});

test('a version not taken in is new while something in it waits, or while that is worked out', () => {
    assert.equal(hashState({ importedAt: null }, 12), 'new');
    assert.equal(hashState({ importedAt: null }, null), 'new');
});

test('a version not taken in with nothing to take is no news: Habbo changed only what the hotel keeps or has', () => {
    assert.equal(hashState({ importedAt: null }, 0), 'nothing-new');
});
