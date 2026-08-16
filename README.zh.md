# dsh-digital-buddy

一个基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）的**数字伙伴 / 对话机器人**框架，采用 **gate + agent 两层架构**：

- **gate 层**：负责把消息应用（QQ via OneBot、本地 mock）接入 dsh，做协议翻译、鉴权、白名单。
- **agent 层**：不是单个 agent，而是一个**编排器**——根据消息的**渠道 / 来源 / 群**，为每个会话装配出**不同的 agent 形态**（人设、preset、模型、工具白名单）。

## 为什么是两层

| 层 | 职责 | 在 dsh 里的实现 |
|---|---|---|
| gate | 消息接入、协议翻译、权限 | `lib/adapters/*`（OneBot WebSocket server、mock HTTP/stdin） |
| agent | 按渠道定制 agent 形态 | `lib/profiles.js` + `lib/bridge.js`（`ctx.agents.create` + `setup` 编排） |

dsh 的"一切皆插件"让它天然适合做 agent 层的编排：渠道差异不是一个硬编码的 if/else，而是**每个渠道绑定一个 profile**，在创建 agent 时动态装配。这就是本项目的核心价值。

## 特性

- **OneBot v11 / QQ**：反向 WebSocket，配合 [NapCat](https://github.com/NapNeko/NapCatQQ) / [Lagrange](https://github.com/LagrangeDev/Lagrange.Core) 接入 QQ；群聊只有 @ 机器人或 @全体 才响应。
- **Mock adapter**：本地 stdin + HTTP 测试，无需任何平台凭据即可跑通端到端。
- **每 chat 一个 agent**：`platform:chatId` 对应一个独立会话，多轮上下文保留，同 chat 串行（不交错）。
- **按渠道定制 agent 形态**（编排层）：
  - `persona`：注入该会话的系统人设（shadow 部署默认人设）
  - `preset`：挂载一个 dsh agent preset
  - `model` / `provider`：按渠道覆盖模型
  - `tools.allow` / `tools.deny`：按渠道限制工具（例如工作群给 shell、闲聊群只读）
- **白名单 + 空闲回收**：`allowedUserIds` 控制谁能驱动 agent；`idleTimeoutMs` 自动回收空闲会话。
- **Slack 风格命令**：`/help` `/reset` `/status` `/model`。

## 安装

```bash
# 从 npm（推荐）
dsh plugin --profile buddy add dsh-digital-buddy

# 从 Git 仓库或本地 checkout（开发）
dsh plugin --profile buddy add link:/path/to/dsh-digital-buddy
```

这会创建一个 headless profile `buddy`，其 bundle 为 `@deepseek-ai/dsh-base` + `dsh-digital-buddy`。启动：

```bash
dsh --profile buddy
```

> 首次启动前，先在你的 profile 的 `cordis.patch.yml` 里启用并配置（见下），或直接参考 [`examples/buddy.profile.yml`](examples/buddy.profile.yml)。

## 配置

插件行默认 `disabled: true`（由 bundle patch 插入）。在 `$DSH_HOME/profiles/buddy/cordis.patch.yml` 里启用：

```yaml
- id: dsh-digital-buddy
  disabled: false
  config:
    adapters:
      mock:
        enabled: true
    profiles:
      default:
        persona: '你是一个友善的数字伙伴。'
```

### 配置参考

| Key | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 总开关。 |
| `adapters.mock.enabled` | `false` | 本地测试 adapter（stdin + HTTP）。 |
| `adapters.mock.port` | `0` | mock HTTP 端口（`0` = 随机）。 |
| `adapters.onebot.enabled` | `false` | 启用 OneBot/QQ adapter。 |
| `adapters.onebot.host` | `0.0.0.0` | 反向 WS 服务绑定地址。 |
| `adapters.onebot.port` | `6700` | 反向 WS 服务端口。 |
| `adapters.onebot.accessToken` | `''` | 可选共享密钥（`Authorization: Bearer <token>`）。 |
| `adapters.onebot.allowedUserIds` | `[]` | 允许的 QQ 号；空 = 所有人。 |
| `agent.cwd` | `''` | agent 会话工作目录；空 = dsh 进程 cwd。 |
| `agent.provider` / `agent.model` | `''` | 兜底模型覆盖；空 = 部署默认。 |
| `agent.preset` | `''` | 兜底 preset；空 = 不挂载。 |
| `agent.maxMessageLength` | `4000` | 单条外发消息最大字符数，超出自动拆分。 |
| `agent.idleTimeoutMs` | `1800000` | 空闲多久回收该 chat 的 agent（`0` = 永不）。 |
| `agent.instructionPrefix` | `''` | 兜底消息前缀。 |
| `profiles` | `{}` | 命名的 agent 形态（见下）。 |
| `routing.default` | `default` | 未命中任何规则的默认 profile 名。 |
| `routing.channels` | `{}` | `platform` 或 `platform:chatId` → profile 名。 |

### agent 层：profiles 编排

`profiles` 里每个 key 是一种 agent 形态：

| Profile 字段 | 说明 |
|---|---|
| `persona` | 系统人设，作为该会话的 persona section 注入。 |
| `preset` | 可选 dsh agent preset id（优先级高于 `agent.preset`）。 |
| `provider` / `model` | 可选模型覆盖（优先级高于 `agent.*`）。 |
| `instructionPrefix` | 可选，每条用户消息的前缀。 |
| `tools.allow` | 工具白名单（只保留这些）。空 = 不限制。 |
| `tools.deny` | 工具黑名单（移除这些）。空 = 不限制。 |

路由匹配优先级：**`platform:chatId`（精确群/私聊）→ `platform`（整个平台）→ `routing.default` → `default`**。

```yaml
profiles:
  default:
    persona: '你是"小buddy",一个友善的数字伙伴。'
  work:
    persona: '你是严谨高效的工作助手。'
    tools:
      deny: [web_search]
routing:
  default: default
  channels:
    onebot: default          # 所有 QQ 走 default
    'onebot:10001': work     # 某个群走 work
```

## OneBot / QQ 接入

1. 部署 [NapCat](https://github.com/NapNeko/NapCatQQ) 或 [Lagrange](https://github.com/LagrangeDev/Lagrange.Core)（OneBot v11 实现端）。
2. 在实现端配置**反向 WebSocket**，地址填本插件监听的 `ws://<host>:<port>`。
3. 若配置了 `accessToken`，在实现端填入相同的 token。
4. 群聊默认只有 @ 机器人 / @全体 / 无 @ 的纯文本才触发；私聊始终响应。

## 命令

| 命令 | 作用 |
|---|---|
| `/help` | 显示帮助。 |
| `/reset` | 清空当前会话上下文。 |
| `/status` | 显示活跃会话 / agent / adapter。 |
| `/model` | 显示当前模型。 |

## 安全须知

- **务必设置白名单**：`allowedUserIds` 为空意味着任何人都能驱动 agent——而 agent 可能执行主机上的工具。
- IM 消息作为 plugin 来源的用户消息注入 agent 会话，**不会绕过**部署自身的审批 / 护栏策略。
- 平台密钥（`accessToken`）写在 profile 的 `cordis.patch.yml` 里，请勿提交到公开仓库。

## 开发与测试

```bash
npm install
node --test test/          # 纯函数单元测试（profiles 路由 + OneBot 消息解析）

# 端到端冒烟（本地 mock，无需平台凭据）：
dsh plugin --profile buddy add link:.
dsh --profile buddy --patch examples/buddy.profile.yml
# 然后:  curl -X POST http://127.0.0.1:9099/mock \
#         -H 'content-type: application/json' -d '{"text":"hi","chatId":"test"}'
```

## Roadmap

- [ ] Web GUI 设置卡（可视化编辑 profiles / 凭据，走 `settings` 命名空间）
- [ ] 更多 gate adapter：飞书、企业微信、Telegram、Discord（参考 [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub)）
- [ ] 多媒体消息（图片/语音）与消息段透传
- [ ] 群聊 @ 过滤的精细化配置（`respondAll`）

## 致谢

本项目的 bridge 驱动模式与 `dsh-headless` 一致，gate 层设计参考了 [dsh-im-hub](https://github.com/ThreeBody6666/dsh-im-hub)（MIT）的 adapter 抽象；agent 编排层（profiles）为本项目独立实现。

## License

MIT
