const test = require('node:test');
const assert = require('node:assert/strict');
test('EventFlow package metadata is valid', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.name, 'eventflow-college-events');
  assert.ok(pkg.scripts.start);
});
