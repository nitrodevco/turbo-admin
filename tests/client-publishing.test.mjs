import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deployedOf } from '../src/pages/client/publishing.ts';

test('the newest commit is live once the build made of it is', () => {
    const repository = { headCommit: '9b51c387d15a5b2a62e85da6e60fcb6b29754c11' };
    const release = { source: 'repository', build: '9b51c387d15a' };

    assert.equal(deployedOf({ repository, release }), true);
    assert.equal(deployedOf({ repository, release: null }), false);
    assert.equal(deployedOf({ repository, release: { ...release, build: '0123456789ab' } }), false);
    assert.equal(deployedOf({ repository: { headCommit: null }, release }), false);
    assert.equal(deployedOf({ repository: null, release }), false);
});
