import test from 'node:test';
import assert from 'node:assert/strict';
import { assistantText, splitText } from '../lib/text.js';

test('splitText: short text is returned unchanged', () => {
  assert.deepEqual(splitText('hello', 10), ['hello']);
});

test('splitText: non-positive maxLen returns the whole text', () => {
  assert.deepEqual(splitText('hello world', 0), ['hello world']);
  assert.deepEqual(splitText('hello world', -5), ['hello world']);
});

test('splitText: splits on newline boundaries when possible', () => {
  const text = 'aaa\nbbb\nccc';
  const chunks = splitText(text, 5);
  assert.deepEqual(chunks, ['aaa', 'bbb', 'ccc']);
});

test('splitText: hard-cuts when no boundary is near', () => {
  const chunks = splitText('abcdefghij', 4);
  assert.deepEqual(chunks, ['abcd', 'efgh', 'ij']);
});

test('splitText: every chunk is within maxLen', () => {
  const text = 'word '.repeat(100).trim();
  const chunks = splitText(text, 12);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 12, `chunk "${chunk}" exceeds maxLen`);
  }
  assert.equal(chunks.join(' '), text.split(' ').join(' '));
});

test('assistantText: keeps only text blocks', () => {
  const message = {
    content: [
      { type: 'text', text: 'hi ' },
      { type: 'tool_use', id: 'x' },
      { type: 'text', text: 'there' }
    ]
  };
  assert.equal(assistantText(message), 'hi there');
});

test('assistantText: empty content yields empty string', () => {
  assert.equal(assistantText({ content: [] }), '');
});
