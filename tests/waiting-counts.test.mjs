import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sumWaiting } from '../src/pages/gamedata/waitingCounts.ts';

test('a source something waits from is not up to date, whatever else is unknown', () => {
    assert.deepEqual(sumWaiting([{ count: 0 }, { count: 3 }, { count: 4 }]), { state: 'waiting', total: 7 });
    assert.deepEqual(sumWaiting([{ count: null }, { count: 2 }, { count: null, note: 'unreadable' }]), { state: 'waiting', total: 2 });
});

test('a count still worked out, or one that can\'t be had, is not up to date', () => {
    assert.equal(sumWaiting([{ count: 0 }, { count: null }]).state, 'reading');
    assert.equal(sumWaiting([{ count: null }, { count: null, note: 'unreadable' }]).state, 'unread');
});

test('only every count in at nothing is up to date', () => {
    assert.equal(sumWaiting([{ count: 0 }, { count: 0 }]).state, 'none');
});
