# dsh-digital-buddy

A **digital companion / chatbot** framework for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh), built as a **two-layer gate + agent architecture**:

- **Gate layer** connects messaging apps (QQ via OneBot, plus a local mock) to dsh — protocol translation, auth, and allow-lists.
- **Agent layer** is not a single agent but an **orchestrator**: it shapes a *different* agent (persona, preset, model, tool mask) per **channel / source / chat**.

## Why two layers

| Layer | Responsibility | Implemented as |
|---|---|---|
| gate | message ingress, protocol translation, permission | `lib/adapters/*` (OneBot WebSocket server, mock HTTP/stdin) |
| agent | per-channel agent shaping | `lib/profiles.js` + `lib/bridge.js` (`ctx.agents.create` + `setup` composition) |

dsh's "everything is a plugin" design makes it a natural fit for the agent layer: a channel's difference is not a hardcoded branch, but **a profile bound to that channel** and composed at agent-creation time. That is the core value here.

## Features

- **OneBot v11 / QQ**: reverse WebSocket, pairing with [NapCat](https://github.com/NapNeko/NapCatQQ) / [Lagrange](https://github.com/LagrangeDev/Lagrange.Core). Group messages answer only when the bot is mentioned (or `@all`, or not mentioned at all).
- **Mock adapter**: local stdin + HTTP for end-to-end testing without platform credentials.
- **One agent per chat**: `platform:chatId` → one independent session with multi-turn context; turns per chat are serialized.
- **Per-channel agent shaping** (the orchestrator):
  - `persona`: injects a system persona (shadowing the deployment persona)
  - `preset`: mounts a dsh agent preset
  - `model` / `provider`: per-channel model override
  - `tools.allow` / `tools.deny`: per-channel tool mask
- **Allow-list + idle reaping**: `allowedUserIds` gates who can drive the agent; `idleTimeoutMs` disposes idle chats.
- **Slack-style commands**: `/help` `/reset` `/status` `/model`.

## Install

```bash
# From npm (recommended)
dsh plugin --profile buddy add dsh-digital-buddy

# From a Git repo or local checkout (development)
dsh plugin --profile buddy add link:/path/to/dsh-digital-buddy
```

This creates a headless profile `buddy` whose bundles are `@deepseek-ai/dsh-base` + `dsh-digital-buddy`. Boot it:

```bash
dsh --profile buddy
```

Enable and configure it first in your profile's `cordis.patch.yml` (see below), or copy [`examples/buddy.profile.yml`](examples/buddy.profile.yml).

## Configure

The plugin row is inserted `disabled: true` by the bundle patch. Enable it in `$DSH_HOME/profiles/buddy/cordis.patch.yml`:

```yaml
- id: dsh-digital-buddy
  disabled: false
  config:
    adapters:
      mock:
        enabled: true
    profiles:
      default:
        persona: 'You are a friendly digital companion.'
```

### Reference

| Key | Default | Description |
|---|---|---|
| `enabled` | `true` | Master switch. |
| `adapters.mock.enabled` | `false` | Local test adapter (stdin + HTTP). |
| `adapters.mock.port` | `0` | Mock HTTP port (`0` = ephemeral). |
| `adapters.onebot.enabled` | `false` | Enable the OneBot/QQ adapter. |
| `adapters.onebot.host` | `0.0.0.0` | Reverse-WS server bind host. |
| `adapters.onebot.port` | `6700` | Reverse-WS server port. |
| `adapters.onebot.accessToken` | `''` | Optional shared secret (`Authorization: Bearer <token>`). |
| `adapters.onebot.allowedUserIds` | `[]` | Allowed QQ ids; empty = everyone. |
| `agent.cwd` | `''` | Agent session cwd; empty = dsh process cwd. |
| `agent.provider` / `agent.model` | `''` | Fallback model override; empty = deployment default. |
| `agent.preset` | `''` | Fallback preset; empty = none. |
| `agent.maxMessageLength` | `4000` | Max chars per outbound message; longer replies split. |
| `agent.idleTimeoutMs` | `1800000` | Idle ms before a chat's agent is disposed (`0` = never). |
| `agent.instructionPrefix` | `''` | Fallback message prefix. |
| `profiles` | `{}` | Named agent shapes (below). |
| `routing.default` | `default` | Profile name when no rule matches. |
| `routing.channels` | `{}` | `platform` or `platform:chatId` → profile name. |

### Agent layer: profile orchestration

Each key in `profiles` is one agent shape:

| Profile field | Description |
|---|---|
| `persona` | System persona injected as that session's persona section. |
| `preset` | Optional dsh agent preset id (wins over `agent.preset`). |
| `provider` / `model` | Optional model override (wins over `agent.*`). |
| `instructionPrefix` | Optional prefix per user message. |
| `tools.allow` | Tool allow-list (keep only). Empty = no restriction. |
| `tools.deny` | Tool deny-list (remove). Empty = no restriction. |

Routing priority: **`platform:chatId` → `platform` → `routing.default` → `default`**.

```yaml
profiles:
  default:
    persona: 'You are a friendly digital companion.'
  work:
    persona: 'You are a precise, efficient work assistant.'
    tools:
      deny: [web_search]
routing:
  default: default
  channels:
    onebot: default
    'onebot:10001': work   # a specific QQ group gets the "work" companion
```

## OneBot / QQ

1. Run [NapCat](https://github.com/NapNeko/NapCatQQ) or [Lagrange](https://github.com/LagrangeDev/Lagrange.Core) (OneBot v11).
2. Point its **reverse WebSocket** at `ws://<host>:<port>`.
3. If you set `accessToken`, configure the same token in the client.
4. Group messages only trigger on mention (or no mention); private messages always trigger.

## Commands

| Command | Effect |
|---|---|
| `/help` | Show help. |
| `/reset` | Clear this chat's context. |
| `/status` | Show active chats / agents / adapters. |
| `/model` | Show the current model. |

## Security

- **Force an allow-list.** An empty `allowedUserIds` lets anyone drive the agent, which can execute host tools.
- IM messages enter sessions as plugin-originated user messages; they do **not** bypass the deployment's approval/guardrail policy.
- Keep secrets (`accessToken`) in the profile `cordis.patch.yml`; never commit them.

## Development

```bash
npm install
node --test test/          # pure-function unit tests (profile routing + OneBot message parsing)

# End-to-end smoke test (local mock, no platform credentials):
dsh plugin --profile buddy add link:.
dsh --profile buddy --patch examples/buddy.profile.yml
# then:  curl -X POST http://127.0.0.1:9099/mock \
#         -H 'content-type: application/json' -d '{"text":"hi","chatId":"test"}'
```

## Roadmap

- [ ] Web GUI settings card (visual profile/credential editing via the `settings` namespace)
- [ ] More gate adapters: Feishu, WeCom, Telegram, Discord (see [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub))
- [ ] Rich media (image/voice) and segment passthrough
- [ ] Finer group-mention control (`respondAll`)

## Acknowledgments

The bridge driving pattern follows `dsh-headless`; the gate-layer design is informed by [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub) (MIT). The agent-orchestration layer (profiles) is implemented independently.

## License

MIT
