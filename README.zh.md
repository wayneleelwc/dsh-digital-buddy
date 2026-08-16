<div align="center">
  <h1>dsh-digital-buddy</h1>
  <p align="center">
    一个基于 <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a>（dsh）的 <b>gate + agent</b> 数字伙伴框架。
  </p>
  <p align="center">
    把消息应用（QQ via OneBot、本地 mock）接入 dsh，并为<b>每个渠道装配出不同的 agent</b>——人设、preset、模型、工具集各不相同。
  </p>
  <p align="center">
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/github/license/wayneleelwc/dsh-digital-buddy"></a>
    <a href="https://www.npmjs.com/package/dsh-digital-buddy"><img alt="npm" src="https://img.shields.io/npm/v/dsh-digital-buddy"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy"><img alt="GitHub stars" src="https://img.shields.io/github/stars/wayneleelwc/dsh-digital-buddy"></a>
    <a href="https://nodejs.org"><img alt="Node" src="https://img.shields.io/badge/node-%3E%3D22-339933"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/actions"><img alt="CI" src="https://github.com/wayneleelwc/dsh-digital-buddy/actions/workflows/ci.yml/badge.svg"></a>
    <a href="https://github.com/wayneleelwc/dsh-digital-buddy/blob/main/README.md"><img alt="English" src="https://img.shields.io/badge/English-README-blue"></a>
  </p>
</div>

> **面向想在 QQ / 各消息应用上搭建聊天机器人或数字伙伴的开发者**：dsh-digital-buddy 把一个 DeepSeek Harness agent 变成多渠道伙伴，而且——不同于单个机器人——它通过声明式 profile **为每个渠道/群装配出不同的 agent 形态**。

## 目录

- [为什么](#为什么)
- [快速开始](#快速开始)
- [特性](#特性)
- [架构](#架构)
- [配置](#配置)
- [agent 编排（profiles）](#agent-编排profiles)
- [OneBot / QQ 接入](#onebot--qq-接入)
- [命令](#命令)
- [环境要求](#环境要求)
- [开发](#开发)
- [路线图](#路线图)
- [安全](#安全)
- [贡献](#贡献)
- [许可证](#许可证)
- [致谢](#致谢)

## 为什么

大多数 IM 桥接把所有会话都映射到**同一个固定 agent**。一旦"工作群需要 shell 权限、公开群必须只读"，这种设计就崩了。

dsh-digital-buddy 把问题拆成两层：

| 层 | 职责 | 实现 |
|---|---|---|
| **gate** | 消息接入、协议翻译、鉴权、白名单 | `lib/adapters/*`（OneBot WebSocket server、mock HTTP/stdin） |
| **agent** | 按渠道定制 agent 形态（是**编排器**，不是单个 agent） | `lib/profiles.js` + `lib/bridge.js` |

因为 dsh 是"一切皆插件"，渠道差异**不是**硬编码的 `if/else`，而是一个 **profile**（人设 + preset + 模型 + 工具掩码），绑定到该渠道、在创建 agent 时动态装配。

## 快速开始

```bash
# 1. 创建 profile 并安装插件
dsh plugin --profile buddy add dsh-digital-buddy

# 2. 在 $DSH_HOME/profiles/buddy/cordis.patch.yml 里启用 mock adapter
#    （参考 examples/buddy.profile.yml）

# 3. 启动
dsh --profile buddy
```

向 mock 端点发一条消息：

```bash
curl -X POST http://127.0.0.1:9099/mock \
  -H 'content-type: application/json' \
  -d '{"text":"你好","chatId":"test-1"}'
```

预期回复（打印在进程 stdout）：

```
[mock reply -> test-1] 你好呀！我是小buddy，你的数字伙伴 👋
```

接入真实平台请见 [OneBot / QQ 接入](#onebot--qq-接入)。

## 特性

**渠道（gate 层）**

- **OneBot v11 / QQ** —— 反向 WebSocket，配合 [NapCat](https://github.com/NapNeko/NapCatQQ) / [Lagrange](https://github.com/LagrangeDev/Lagrange.Core)；群聊只有 @ 机器人时才响应。
- **Mock** —— stdin + 本地 HTTP，无需平台凭据即可端到端测试。

**agent 层（编排器）**

- **按渠道定制 agent 形态** —— `persona`、`preset`、`provider`/`model`、`tools.allow`/`tools.deny` 按 `platform:chatId` 解析。
- **每 chat 一个 agent** —— `platform:chatId` 对应独立 dsh 会话；多轮上下文保留，同 chat 串行。
- **白名单 + 空闲回收** —— `allowedUserIds` 控制谁能驱动 agent；`idleTimeoutMs` 回收空闲会话。
- **Slack 风格命令** —— `/help`、`/reset`、`/status`、`/model`。

## 架构

```
消息应用 ── adapter ──► Bridge ──► ctx.agents.create({ meta, setup })
   ▲                        │                    │
   └──── 回复文本 ◄──────────┴── session/event ◄───┴── 每 chat 一个 dsh agent
                                 (assistant/message)     (persona + preset + 工具掩码)
```

- 每个 `platform:chatId` 通过路由表解析出一个 **profile**。
- Bridge 创建 agent 时，用 `meta.agentPreset` 挂 preset，并在 `setup(agentCtx)` 里装配 profile：
  - `systemPrompt.section({ name: 'deployment:persona', ... })` —— 注入该渠道的人设，覆盖部署默认人设；
  - `tools.restrict({ allow, deny })` —— 应用该渠道的工具掩码；
  - `installModelSelection(...)` —— 应用该渠道的模型覆盖。
- 入站消息作为 plugin 来源的用户消息进入会话；出站文本从 `session/event`（`assistant/message`）回读，按轮聚合，再按 `agent.maxMessageLength` 分片。

## 配置

插件行由 bundle patch 以 `disabled: true` 插入。在你的 profile 的 `cordis.patch.yml` 里启用并配置：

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
        persona: '你是一个友善的数字伙伴。'
    routing:
      default: default
```

| 配置项 | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 整个伙伴的总开关。 |
| `adapters.mock.enabled` | `false` | 本地测试 adapter（stdin + HTTP）。 |
| `adapters.mock.port` | `0` | mock HTTP 端口（`0` = 随机）。 |
| `adapters.onebot.enabled` | `false` | 启用 OneBot/QQ adapter。 |
| `adapters.onebot.host` | `0.0.0.0` | 反向 WebSocket 服务绑定地址。 |
| `adapters.onebot.port` | `6700` | 反向 WebSocket 服务端口。 |
| `adapters.onebot.accessToken` | `''` | 可选共享密钥（`Authorization: Bearer <token>`）。 |
| `adapters.onebot.allowedUserIds` | `[]` | 允许的 QQ 号；空 = 所有人。 |
| `agent.cwd` | `''` | agent 会话工作目录；空 = dsh 进程 cwd。 |
| `agent.provider` / `agent.model` | `''` | 兜底模型覆盖；空 = 部署默认。 |
| `agent.preset` | `''` | 兜底 agent preset id；空 = 不挂载。 |
| `agent.maxMessageLength` | `4000` | 单条外发消息最大字符数，超出自动拆分。 |
| `agent.idleTimeoutMs` | `1800000` | 空闲多久回收该 chat 的 agent（`0` = 永不）。 |
| `agent.instructionPrefix` | `''` | 兜底消息前缀。 |
| `profiles` | `{}` | 命名的 agent 形态（见下）。 |
| `routing.default` | `default` | 未命中任何规则的默认 profile 名。 |
| `routing.channels` | `{}` | `platform` 或 `platform:chatId` → profile 名。 |

完整带注释的示例见 [`examples/buddy.profile.yml`](examples/buddy.profile.yml)。

## agent 编排（profiles）

`profiles` 里每个 key 是一种 agent 形态：

| Profile 字段 | 说明 |
|---|---|
| `persona` | 系统人设，作为该会话的 `deployment:persona` section 注入。 |
| `preset` | 可选 dsh agent preset id（优先级高于 `agent.preset`）。 |
| `provider` / `model` | 可选模型覆盖（优先级高于 `agent.*`）。 |
| `instructionPrefix` | 可选，每条用户消息的前缀。 |
| `tools.allow` | 工具白名单（只保留这些）。空 = 不限制。 |
| `tools.deny` | 工具黑名单（移除这些）。空 = 不限制。 |

路由匹配优先级：**`platform:chatId`（精确群/私聊）→ `platform`（整个平台）→ `routing.default` → `default`**。

```yaml
profiles:
  default:
    persona: '你是一个友善的数字伙伴。'
  work:
    persona: '你是严谨高效的工作助手。'
    tools:
      deny: [web_search]
routing:
  default: default
  channels:
    onebot: default            # 所有 QQ 会话
    'onebot:10001': work       # 某个 QQ 群使用 work 形态
```

## OneBot / QQ 接入

1. 部署 [NapCat](https://github.com/NapNeko/NapCatQQ) 或 [Lagrange](https://github.com/LagrangeDev/Lagrange.Core)（OneBot v11 实现端）。
2. 配置其**反向 WebSocket** 地址为 `ws://<host>:<port>`。
3. 若设置了 `accessToken`，在客户端填入相同 token。
4. 群聊默认只有 @ 机器人（或无 @）才触发；私聊始终触发。

## 命令

| 命令 | 作用 |
|---|---|
| `/help` | 显示帮助。 |
| `/reset` | 清空当前会话上下文（重建 agent）。 |
| `/status` | 显示活跃会话 / agent / adapter。 |
| `/model` | 显示当前模型。 |

## 环境要求

- **Node.js** ≥ 22（`engines.node`），对应 dsh `@deepseek-ai/dsh` `0.1.0-rc.6`。
- 一个可运行的 dsh 部署，bundle 含 `@deepseek-ai/dsh-base`，且已配置模型。

> **状态：实验性 / 开发者预览。** dsh 本身处于开发者预览、迭代很快，`rc` 版本间可能有破坏性变更；请锁定 `@deepseek-ai/dsh-*` 的 peer 版本。

## 开发

```bash
npm install
node --test               # 纯函数单元测试（profile 路由 + OneBot 消息解析）

# 用 mock adapter 做端到端冒烟：
dsh plugin --profile buddy add link:.
# 启用 mock adapter，然后：
dsh --profile buddy --patch examples/buddy.profile.yml
```

## 路线图

- [ ] Web GUI 设置卡（可视化编辑 profiles / 凭据，走 `settings` 命名空间）
- [ ] 更多 gate adapter：飞书、企业微信、Telegram、Discord（参考 [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub)）
- [ ] 富媒体（图片/语音）与消息段透传
- [ ] 更细的群聊 @ 控制（`respondAll`）

## 安全

- **务必设置白名单**：`allowedUserIds` 为空意味着任何人都能驱动 agent——而 agent 可能执行主机上的工具。
- IM 消息作为 plugin 来源的用户消息进入会话，**不会绕过**部署自身的审批 / 护栏策略。
- 平台密钥（`accessToken`）写在 profile 的 `cordis.patch.yml`，请勿提交到公开仓库。

漏洞请通过 GitHub 私有安全通告（Security 标签页）报告，勿发公开 issue。

## 贡献

欢迎贡献——尤其是新的 gate adapter 和更丰富的 profile 能力。提交较大 PR 前请先开 issue 讨论；路由 / 解析的纯函数逻辑请保持单测覆盖（`node --test`）。

## 许可证

[MIT](LICENSE)

## 致谢

Bridge 的驱动模式沿用了 [`@deepseek-ai/dsh-headless`](https://github.com/deepseek-ai/deepseek-harness)；gate 层 adapter 设计参考了 [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub)（MIT）。agent 编排层（profiles）为本项目独立实现。
