// Adapter registry: instantiate every enabled gate adapter.
//
// Each adapter exposes the minimal surface the Bridge needs:
//   { name: string, start(): Promise<void>, stop(): void }
// and calls `onMessage({ platform, chatId, userId, text, messageId, reply })`
// for every inbound user message. `reply(text)` must deliver one text message
// back to the same chat.

import { createMockAdapter } from './mock.js';
import { createOneBotAdapter } from './onebot.js';

/**
 * @param options - { config, onMessage, logger }.
 * @returns the list of enabled adapter factories (not yet started).
 */
export default function createAdapters(options) {
  const { config, onMessage, logger } = options;
  const adapters = [];
  const common = { onMessage, logger };

  if (config.adapters.mock?.enabled) {
    adapters.push(createMockAdapter({ ...common, ...config.adapters.mock }));
  }
  if (config.adapters.onebot?.enabled) {
    adapters.push(createOneBotAdapter({ ...common, ...config.adapters.onebot }));
  }
  return adapters;
}
