# Contributing to dsh-digital-buddy

Thanks for your interest in contributing! This is a small plugin with a clear
seam between the **gate** layer and the **agent** layer — most contributions
land in exactly one of them.

## Project layout

```
lib/
  index.js              # host plugin entry: name / inject / Config / apply
  bridge.js             # chat -> agent bridge (per-chat sessions, profile shaping)
  profiles.js           # channel -> profile routing (pure, unit-tested)
  text.js               # text helpers (pure, unit-tested)
  adapters/
    index.js            # adapter registry
    mock.js             # local test adapter (stdin + HTTP)
    onebot.js           # QQ via OneBot v11 reverse WebSocket
    onebot-message.js   # OneBot message parsing (pure, unit-tested)
test/                   # node:test unit tests
examples/               # annotated profile config
```

## Development

```bash
npm install
node --test              # or: npm test
```

Node ≥ 22 is required. The runtime `@deepseek-ai/dsh-*` packages are peer
dependencies, provided by your dsh deployment (installed by `dsh plugin add`).

## Adding a new adapter

1. Add a factory in `lib/adapters/<platform>.js` that returns
   `{ name, start(): Promise<void>, stop(): void }`.
2. For every inbound user message, call
   `onMessage({ platform, chatId, userId, text, messageId, reply })`, where
   `reply(text)` delivers one message back to the same chat.
3. Register it in `lib/adapters/index.js`, guarded by
   `config.adapters.<platform>?.enabled`.
4. Add its config schema to `lib/index.js` and document it in the README
   configuration table and `examples/buddy.profile.yml`.
5. Extract any protocol parsing into a pure `*-message.js` module and unit-test
   it (see `onebot-message.js`).

Keep the pure routing/parsing logic unit-tested. Adapters must clean up every
socket, timer, and listener they open in `stop()`.

## Conventions

- Plain ESM JavaScript (`"type": "module"`), no build step.
- Every side effect (listener, socket, timer) is owned by the plugin and
  released in `stop()` / the Cordis disposer.
- Match the existing comment style: explain *why*, not what the code does.

## Commit messages

Use concise, imperative subject lines (e.g. `feat:`, `fix:`, `docs:`,
`refactor:`). Reference issues with `Closes #N`.
