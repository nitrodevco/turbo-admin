import assert from 'node:assert/strict';
import { test } from 'node:test';
import { packDiff } from '../src/pages/packs/packDiff.ts';

test('only the fields that differ are named, one inside another by its path', () => {
    assert.deepEqual(
        packDiff('{"name":"Ours","price":{"credits":5,"points":1},"tags":["a"]}', '{"name":"Ours","price":{"credits":3,"points":1},"tags":["a","b"]}'),
        [
            { field: 'price.credits', hotel: '5', pack: '3' },
            { field: 'tags', hotel: '["a"]', pack: '["a","b"]' },
        ],
    );
});

test('a list of objects is compared row by row, one only a side has whole', () => {
    assert.deepEqual(
        packDiff('{"levels":[{"level":1,"points":5},{"level":2,"points":5}]}', '{"levels":[{"level":1,"points":5},{"level":2,"points":9},{"level":3}]}'),
        [
            { field: 'levels 2.points', hotel: '5', pack: '9' },
            { field: 'levels 3', hotel: null, pack: '{"level":3}' },
        ],
    );
});

test('a field one side hasn\'t is told from an empty one', () => {
    assert.deepEqual(
        packDiff('{"own":1,"text":""}', '{"text":null}'),
        [
            { field: 'text', hotel: '', pack: 'null' },
            { field: 'own', hotel: '1', pack: null },
        ],
    );
});

test('the order fields are written in is no difference', () => {
    assert.deepEqual(packDiff('{"rows":[{"a":1,"b":2}]}', '{"rows":[{"b":2,"a":1}]}'), []);
});

test('what is no object is compared whole', () => {
    assert.deepEqual(packDiff('"Hello"', '"Hi"'), [{ field: '', hotel: 'Hello', pack: 'Hi' }]);
    assert.deepEqual(packDiff('a bundle of 12 KB', 'a bundle of 14 KB'), [{ field: '', hotel: 'a bundle of 12 KB', pack: 'a bundle of 14 KB' }]);
});
