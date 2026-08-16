import test from 'node:test';
import assert from 'node:assert/strict';
import { extractText, isAddressedToSelf } from '../lib/adapters/onebot-message.js';

test('extractText: array segments keep only text', () => {
  const msg = [
    { type: 'at', data: { qq: '123' } },
    { type: 'text', data: { text: 'hello ' } },
    { type: 'text', data: { text: 'world' } }
  ];
  assert.equal(extractText(msg), 'hello world');
});

test('extractText: CQ string drops CQ codes', () => {
  assert.equal(extractText('[CQ:at,qq=123] hi there'), 'hi there');
});

test('extractText: non-message input yields empty string', () => {
  assert.equal(extractText(undefined), '');
  assert.equal(extractText(42), '');
});

test('isAddressedToSelf: no mention means addressed', () => {
  const msg = [{ type: 'text', data: { text: 'hi' } }];
  assert.equal(isAddressedToSelf(msg, '100'), true);
});

test('isAddressedToSelf: mention of self means addressed', () => {
  const msg = [{ type: 'at', data: { qq: '100' } }, { type: 'text', data: { text: 'go' } }];
  assert.equal(isAddressedToSelf(msg, '100'), true);
});

test('isAddressedToSelf: mention of someone else is not addressed', () => {
  const msg = [{ type: 'at', data: { qq: '999' } }, { type: 'text', data: { text: 'go' } }];
  assert.equal(isAddressedToSelf(msg, '100'), false);
});

test('isAddressedToSelf: @all is addressed', () => {
  const msg = [{ type: 'at', data: { qq: 'all' } }];
  assert.equal(isAddressedToSelf(msg, '100'), true);
});

test('isAddressedToSelf: string form cannot be inspected, treated as addressed', () => {
  assert.equal(isAddressedToSelf('raw string', '100'), true);
});
