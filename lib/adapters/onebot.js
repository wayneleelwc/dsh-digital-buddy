// OneBot v11 adapter — QQ messaging over reverse WebSocket.
//
// The OneBot client (NapCat, Lagrange, etc.) connects *to* this adapter as a
// WebSocket client ("reverse WS"). This adapter is therefore a WebSocket
// server. Configure the client's reverse-WS endpoint as:
//
//   ws://<host>:<port>
//
// and set the same access token (Authorization: Bearer <token>) if you enable
// one. Group messages are answered only when the bot is mentioned (or the
// message has no mention at all); private messages are always answered.
//
// Docs: https://github.com/botuniverse/onebot-11

import { WebSocketServer } from 'ws';
import { extractText, isAddressedToSelf } from './onebot-message.js';

export { extractText, isAddressedToSelf };

/**
 * @param options - { host, port, accessToken, allowedUserIds, onMessage, logger }.
 */
export function createOneBotAdapter(options) {
  const {
    host = '0.0.0.0',
    port = 6700,
    accessToken = '',
    onMessage,
    logger
  } = options;

  let wss;

  /** One WS connection from one OneBot client; owns its own echo counter. */
  function handleConnection(ws) {
    let echoSeq = 0;
    let selfId;
    const pending = new Map();

    /** Send one OneBot API action and await its response (matched by echo). */
    const send = (action, params) => new Promise((resolve, reject) => {
      if (ws.readyState !== 1 /* OPEN */) {
        reject(new Error(`onebot ${action}: connection not open`));
        return;
      }
      const echo = String(++echoSeq);
      const timeout = setTimeout(() => {
        pending.delete(echo);
        reject(new Error(`onebot ${action} timeout`));
      }, 15_000);
      pending.set(echo, { resolve, reject, timeout });
      ws.send(JSON.stringify({ action, params, echo }), (error) => {
        if (error !== undefined && error !== null) {
          clearTimeout(timeout);
          pending.delete(echo);
          reject(error);
        }
      });
    });

    function handleEvent(payload) {
      // Cache the bot's id from whichever event carries it (lifecycle first,
      // then every message event).
      if (payload?.self_id !== undefined) selfId = payload.self_id;
      if (payload?.post_type === 'meta_event' && payload?.meta_event_type === 'lifecycle') {
        logger?.info?.(`dsh-digital-buddy: onebot client connected (self_id ${selfId ?? 'unknown'})`);
        return;
      }
      if (payload?.post_type !== 'message') return;
      if (payload?.message_type !== 'group' && payload?.message_type !== 'private') return;

      const isGroup = payload.message_type === 'group';
      const message = payload.message;

      // In groups, only answer when addressed to the bot.
      if (isGroup && !isAddressedToSelf(message, selfId ?? payload.self_id)) return;

      const text = extractText(message);
      if (text === '') return;

      const chatId = String(isGroup ? payload.group_id : payload.user_id);
      const userId = String(payload.sender?.user_id ?? payload.user_id ?? '');
      const messageId = String(payload.message_id ?? '');

      const reply = (replyText) => {
        if (isGroup) {
          return send('send_group_msg', { group_id: Number(chatId), message: replyText });
        }
        return send('send_private_msg', { user_id: Number(chatId), message: replyText });
      };

      onMessage({
        platform: 'onebot',
        chatId,
        userId,
        text,
        messageId,
        reply
      }).catch((error) => {
        logger?.warn?.(`dsh-digital-buddy: onebot message handling failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    }

    ws.on('message', (data) => {
      let payload;
      try {
        payload = JSON.parse(data.toString());
      } catch {
        return;
      }
      // API response: match by echo.
      if (payload?.echo !== undefined && pending.has(String(payload.echo))) {
        const p = pending.get(String(payload.echo));
        pending.delete(String(payload.echo));
        clearTimeout(p.timeout);
        if (payload.status === 'failed') {
          p.reject(new Error(`onebot ${payload.retcode}: ${payload.message ?? 'failed'}`));
        } else {
          p.resolve(payload.data);
        }
        return;
      }
      // Event.
      if (payload?.post_type !== undefined) handleEvent(payload);
    });

    ws.on('close', () => {
      for (const p of pending.values()) {
        clearTimeout(p.timeout);
        p.reject(new Error('onebot connection closed'));
      }
      pending.clear();
    });
    ws.on('error', (error) => {
      logger?.warn?.(`dsh-digital-buddy: onebot ws error: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  return {
    name: 'onebot',
    async start() {
      wss = new WebSocketServer({ host, port });
      wss.on('connection', (ws, req) => {
        if (accessToken !== '') {
          const auth = req.headers.authorization ?? '';
          if (auth !== `Bearer ${accessToken}`) {
            ws.close(4001, 'Unauthorized');
            return;
          }
        }
        handleConnection(ws);
      });
      await new Promise((resolve, reject) => {
        wss.once('listening', resolve);
        wss.once('error', reject);
      });
      logger?.info?.(`dsh-digital-buddy: onebot adapter listening on ws://${host}:${port}`);
    },
    stop() {
      if (wss === undefined) return;
      for (const client of wss.clients) client.terminate();
      wss.close();
    }
  };
}
