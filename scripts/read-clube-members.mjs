import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function parseMembers(text) {
  const members = [];
  const seen = new Set();
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const username = raw.trim();
    if (!username || username.startsWith('#')) continue;
    if (!/^[A-Za-z0-9_]+$/.test(username)) {
      throw new Error(`Invalid Letterboxd username on line ${index + 1}: ${username}`);
    }
    const key = username.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate Letterboxd username on line ${index + 1}: ${username}`);
    seen.add(key);
    members.push(username);
  }
  if (!members.length) throw new Error('No members configured in clube-members.txt');
  return members;
}

export function readMembers(file = new URL('../clube-members.txt', import.meta.url)) {
  return parseMembers(readFileSync(file, 'utf8'));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    console.log(readMembers(process.argv[2]).join('\n'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
