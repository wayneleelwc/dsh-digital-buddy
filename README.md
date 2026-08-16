<div align="center">
  <h1>dsh-digital-buddy</h1>
  <p align="center">
    A <b>gate + agent</b> digital companion framework for <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a> (dsh).
  </p>
  <p align="center">
    Connect messaging apps (QQ via OneBot, local mock) to dsh, and shape a <b>different agent per channel</b> — persona, preset, model, and tool set.
  </p>
  <p align="center">
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/github/license/wayneleelwc/dsh-digital-buddy"></a>
    <a href="https://www.npmjs.com/package/dsh-digital-buddy"><img alt="npm" src="https://img.shields.io/npm/v/dsh-digital-buddy"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy"><img alt="GitHub stars" src="https://img.shields.io/github/stars/wayneleelwc/dsh-digital-buddy"></a>
    <a href="https://nodejs.org"><img alt="Node" src="https://img.shields.io/badge/node-%3E%3D22-339933"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/actions"><img alt="CI" src="https://github.com/wayneleelwc/dsh-digital-buddy/actions/workflows/ci.yml/badge.svg"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/blob/main/README.zh.md"><img alt="简体中文" src="https://img.shields.io/badge/中文-README-blue"></a>
  </p>
</div>

> **For users who want a chatbot or digital companion on QQ / messaging apps**: dsh-digital-buddy turns a DeepSeek Harness agent into a multi-channel companion, and — unlike a single bot — **composes a different agent shape for each channel or chat** through a declarative profile.

## Contents

- [Why](#why)
- [Quickstart](#quickstart)
- [Features](#features)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Agent orchestration (profiles)](#agent-orchestration-profiles)
- [OneBot / QQ setup](#onebot--qq-setup)
- [Commands](#commands)
- [Requirements](#requirements)
- [Development](#development)
- [Roadmap](#roadmap)
- [Security](#security)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Why

Most IM-bot bridges map every chat to **one** fixed agent. That falls apart the moment a work group needs shell access while a public group must be read-only.

dsh-digital-buddy splits the problem into two layers:

| Layer | Responsibility | Built with |
|---|---|---|
| **gate** | message ingress, protocol translation, auth, allow-lists | `lib/adapters/*` (OneBot WebSocket server, mock HTTP/stdin) |
| **agent** | per-channel agent shaping (an *orchestrator*, not one agent) | `lib/profiles.js` + `lib/bridge.js` |

Because dsh is "everything is a plugin", a channel's difference is **not** a hardcoded `if/else` — it is a **profile** (persona + preset + model + tool mask) bound to that channel and composed at agent-creation time.

## Quickstart

```bash
# 1. Create a profile and install the plugin
dsh plugin --profile buddy add dsh-digital-buddy

# 2. Enable the mock adapter (see examples/buddy.profile.yml)
#    in $DSH_HOME/profiles/buddy/cordis.patch.yml

# 3. Boot
dsh --profile buddy
```

Send a message to the mock endpoint:

```bash
curl -X POST http://127.0.0.1:9099/mock \
  -H 'content-type: application/json' \
  -d '{"text":"hello","chatId":"test-1"}'
```

Expected reply (printed to the process stdout):

```
[mock reply -> test-1] 你好呀！我是小buddy，你的数字伙伴 👋
```

For a real platform, jump to [OneBot / QQ setup](#onebot--qq-setup).

## Features

**Channels**

- **OneBot v11 / QQ** — reverse WebSocket, pairing with [NapCat](https://github.com/NapNeko/NapCatQQ) or [Lagrange](https://github.com/LagrangeDev/Lagrange.Core); group messages answer only when the bot is mentioned.
- **Mock** — stdin + local HTTP for end-to-end testing with no platform credentials.

**Agent layer (the orchestrator)**

- **Per-channel agent shapes** — `persona`, `preset`, `provider`/`model`, and `tools.allow`/`tools.deny` resolved per `platform:chatId`.
- **One agent per chat** — `platform:chatId` maps to an independent dsh session; multi-turn context is retained and turns per chat are serialized.
- **Allow-list + idle reaping** — `allowedUserIds` gates who can drive the agent; `idleTimeoutMs` disposes idle chats.
- **Slack-style commands** — `/help`, `/reset`, `/status`, `/model`.

## Architecture

```
messaging app ── adapter ──► Bridge ──► ctx.agents.create({ meta, setup })
   ▲                          │                    │
   └──── reply text ◄─────────┴── session/event ◄───┴── per-chat dsh agent
                                   (assistant/message)    (persona + preset + tool mask)
```

- Each `platform:chatId` resolves to a **profile** via the routing table.
- The Bridge creates the agent with `meta.agentPreset` and composes the profile inside `setup(agentCtx)`:
  - `systemPrompt.section({ name: 'deployment:persona', ... })` — injects the channel's persona, shadowing the deployment persona;
  - `tools.restrict({ allow, deny })` — applies the channel's tool mask;
  - `installModelSelection(...)` — applies the channel's model override.
- Inbound messages enter the session as plugin-originated user messages; outbound text is read back from `session/event` (`assistant/message`), aggregated per turn, then chunked to `agent.maxMessageLength`.

## Configuration

The plugin row is inserted `disabled: true` by the bundle patch. Enable and configure it in your profile's `cordis.patch.yml`.

```yaml
- id: dsh-digital-buddy
  disabled: false
  config:
    adapters:
      mock: { enabled: true }
      onebot:
        enabled: true
        host: 0.0.0.0
        port: 6700
        accessToken: ''
        allowedUserIds: [10001]
    agent:
      maxMessageLength: 4000
      idleTimeoutMs: 1800000
    profiles:
      default:
        persona: 'You are a friendly digital companion.'
    routing:
      default: default
```

| Key | Default | Description |
|---|---|---|
| `enabled` | `true` | Master switch for the whole companion. |
| `adapters.mock.enabled` | `false` | Local test adapter (stdin + HTTP). |
| `adapters.mock.port` | `0` | Mock HTTP port (`0` = ephemeral). |
| `adapters.onebot.enabled` | `false` | Enable the OneBot/QQ adapter. |
| `adapters.onebot.host` | `0.0.0.0` | Reverse-WebSocket server bind host. |
| `adapters.onebot.port` | `6700` | Reverse-WebSocket server port. |
| `adapters.onebot.accessToken` | `''` | Optional shared secret (`Authorization: Bearer <token>`). |
| `adapters.onebot.allowedUserIds` | `[]` | Allowed QQ ids; empty = everyone. |
| `agent.cwd` | `''` | Agent session cwd; empty = dsh process cwd. |
| `agent.provider` / `agent.model` | `''` | Fallback model override; empty = deployment default. |
| `agent.preset` | `''` | Fallback agent preset id; empty = none. |
| `agent.maxMessageLength` | `4000` | Max chars per outbound message; longer replies split. |
| `agent.idleTimeoutMs` | `1800000` | Idle ms before a chat's agent is disposed (`0` = never). |
| `agent.instructionPrefix` | `''` | Fallback prefix prepended to every user message. |
| `profiles` | `{}` | Named agent shapes (see below). |
| `routing.default` | `default` | Profile name when no channel rule matches. |
| `routing.channels` | `{}` | `platform` or `platform:chatId` → profile name. |

A complete annotated example lives in [`examples/buddy.profile.yml`](examples/buddy.profile.yml).

## Agent orchestration (profiles)

Each key in `profiles` is one agent shape:

| Profile field | Description |
|---|---|
| `persona` | System persona injected as that session's `deployment:persona` section. |
| `preset` | Optional dsh agent preset id (wins over `agent.preset`). |
| `provider` / `model` | Optional model override (wins over `agent.*`). |
| `instructionPrefix` | Optional prefix per user message. |
| `tools.allow` | Tool allow-list (keep only these). Empty = no restriction. |
| `tools.deny` | Tool deny-list (remove these). Empty = no restriction. |

Routing priority: **`platform:chatId` (exact chat) → `platform` (whole platform) → `routing.default` → `default`**.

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
    onebot: default            # every QQ chat
    'onebot:10001': work       # one specific QQ group gets the "work" shape
```

## OneBot / QQ setup

1. Run [NapCat](https://github.com/NapNeko/NapCatQQ) or [Lagrange](https://github.com/LagrangeDev/Lagrange.Core) (an OneBot v11 implementation).
2. Configure its **reverse WebSocket** endpoint to `ws://<host>:<port>`.
3. If `accessToken` is set, configure the same token in the client.
4. Group messages trigger only on mention (or no mention); private messages always trigger.

## Commands

| Command | Effect |
|---|---|
| `/help` | Show help. |
| `/reset` | Clear this chat's context (fresh agent). |
| `/status` | Show active chats / agents / adapters. |
| `/model` | Show the current model. |

## Requirements

- **Node.js** ≥ 22 (`engines.node`), matching dsh `@deepseek-ai/dsh` `0.1.0-rc.6`.
- A running dsh deployment with `@deepseek-ai/dsh-base` and a configured model.

> **Status: experimental / developer preview.** dsh itself is in developer preview and iterating rapidly; expect compatibility-breaking changes across `rc` releases. Pin the `@deepseek-ai/dsh-*` peer versions.

## Development

```bash
npm install
node --test               # pure-function unit tests (profile routing + OneBot parsing)

# End-to-end smoke test with the mock adapter:
dsh plugin --profile buddy add link:.
# enable the mock adapter, then:
dsh --profile buddy --patch examples/buddy.profile.yml
```

## Roadmap

- [ ] Web GUI settings card (visual profile/credential editing via the `settings` namespace)
- [ ] More gate adapters: Feishu, WeCom, Telegram, Discord (see [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub))
- [ ] Rich media (image/voice) and segment passthrough
- [ ] Finer group-mention control (`respondAll`)

## Security

- **Force an allow-list.** An empty `allowedUserIds` lets anyone drive the agent, which can execute host tools.
- IM messages enter sessions as plugin-originated user messages; they do **not** bypass the deployment's approval/guardrail policy.
- Keep secrets (`accessToken`) in the profile `cordis.patch.yml`; never commit them.

Report vulnerabilities via a private GitHub advisory (Security tab), not a public issue.

## Contributing

Contributions are welcome — especially new gate adapters and richer profile capabilities. Open an issue to discuss a change before submitting a large PR. Please keep the pure routing/parsing logic unit-tested (`node --test`).

## License

[MIT](LICENSE)

## Acknowledgements

The bridge driving pattern follows [`@deepseek-ai/dsh-headless`](https://github.com/deepseek-ai/deepseek-harness); the gate-layer adapter design is informed by [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub) (MIT). The agent-orchestration layer (profiles) is implemented independently.
