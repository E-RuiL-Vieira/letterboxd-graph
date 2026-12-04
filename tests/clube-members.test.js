import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMembers, readMembers } from '../scripts/read-clube-members.mjs';

test('preserves order and casing, ignores blank lines and comments, supports CRLF', () => {
  assert.deepEqual(parseMembers('\ufeff# Clube\r\n pzv \r\n\r\nfoxdie_\r\nArjuna196\r\n'), ['pzv', 'foxdie_', 'Arjuna196']);
});
test('rejects duplicate usernames regardless of casing', () => {
  assert.throws(() => parseMembers('pzv\nPZV'), /Duplicate/);
});
test('rejects invalid usernames', () => {
  for (const value of ['../pzv', '@pzv', 'foo bar', '-foo', 'https://letterboxd.com/pzv/']) {
    assert.throws(() => parseMembers(value), /Invalid/);
  }
});
test('rejects an empty member list', () => {
  assert.throws(() => parseMembers('# empty\n\n'), /No members/);
});
test('reads the configured roster', () => {
  const members = readMembers();
  assert.ok(members.length > 0);
  assert.equal(new Set(members.map(name => name.toLowerCase())).size, members.length);
});
