import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROFILE_NAME,
  normalizeProfile,
  resolveProfileName,
  resolveProfile
} from '../lib/profiles.js';

test('resolveProfileName: exact chat beats platform beats default', () => {
  const routing = {
    default: 'default',
    channels: {
      onebot: 'casual',
      'onebot:10001': 'work'
    }
  };
  assert.equal(resolveProfileName(routing, 'onebot', '10001'), 'work');
  assert.equal(resolveProfileName(routing, 'onebot', '20002'), 'casual');
  assert.equal(resolveProfileName(routing, 'mock', 'stdin'), 'default');
});

test('resolveProfileName: missing routing falls back to default profile name', () => {
  assert.equal(resolveProfileName(undefined, 'onebot', '10001'), DEFAULT_PROFILE_NAME);
  assert.equal(resolveProfileName({}, 'onebot', '10001'), DEFAULT_PROFILE_NAME);
});

test('normalizeProfile: fills every field with defaults', () => {
  const p = normalizeProfile('x', {});
  assert.equal(p.name, 'x');
  assert.equal(p.persona, '');
  assert.equal(p.preset, '');
  assert.equal(p.provider, '');
  assert.equal(p.model, '');
  assert.equal(p.instructionPrefix, '');
  assert.equal(p.tools.allow, undefined);
  assert.equal(p.tools.deny, undefined);
});

test('normalizeProfile: empty tool lists mean no restriction', () => {
  const p = normalizeProfile('x', { tools: { allow: [], deny: [] } });
  assert.equal(p.tools.allow, undefined);
  assert.equal(p.tools.deny, undefined);
});

test('normalizeProfile: non-empty tool lists are preserved', () => {
  const p = normalizeProfile('x', { tools: { allow: ['bash'], deny: ['web'] } });
  assert.deepEqual(p.tools.allow, ['bash']);
  assert.deepEqual(p.tools.deny, ['web']);
});

test('resolveProfile: falls back to the default profile when routed profile is missing', () => {
  const profiles = { default: { persona: 'fallback' } };
  const routing = { default: 'missing', channels: {} };
  const p = resolveProfile(routing, profiles, 'onebot', '1');
  assert.equal(p.name, 'missing');
  assert.equal(p.persona, 'fallback');
});

test('resolveProfile: picks the routed profile by platform', () => {
  const profiles = {
    default: { persona: 'base' },
    work: { persona: 'worker' }
  };
  const routing = { default: 'default', channels: { onebot: 'work' } };
  assert.equal(resolveProfile(routing, profiles, 'onebot', '9').persona, 'worker');
  assert.equal(resolveProfile(routing, profiles, 'mock', 'x').persona, 'base');
});
