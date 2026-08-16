import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockAdapter } from '../lib/adapters/mock.js';

test('mock adapter: health check + message round-trip', async () => {
  const received = [];
  const adapter = createMockAdapter({
    port: 0,
    onMessage: async (input) => {
      received.push(input);
      await input.reply('pong');
    }
  });

  const { port } = await adapter.start();
  const base = `http://127.0.0.1:${port}`;

  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);

  const res = await fetch(`${base}/mock`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'hi', chatId: 'c1', userId: 'u1' })
  });
  assert.equal(res.status, 200);

  assert.equal(received.length, 1);
  assert.equal(received[0].platform, 'mock');
  assert.equal(received[0].chatId, 'c1');
  assert.equal(received[0].userId, 'u1');
  assert.equal(received[0].text, 'hi');
  assert.equal(received[0].messageId.startsWith('mock-'), true);
  assert.equal(typeof received[0].reply, 'function');

  adapter.stop();
});

test('mock adapter: non-POST route returns 405', async () => {
  const adapter = createMockAdapter({ port: 0, onMessage: async () => {} });
  const { port } = await adapter.start();
  const res = await fetch(`http://127.0.0.1:${port}/mock`);
  assert.equal(res.status, 405);
  adapter.stop();
});
