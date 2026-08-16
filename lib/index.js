// dsh-digital-buddy — a two-layer digital companion for DeepSeek Harness (dsh).
//
// This is a dsh *bundle* plugin: package.json declares `dsh.bundle.patch` →
// ./cordis.patch.yml, which inserts the `dsh-digital-buddy` row into the
// profile's Cordis loader tree. When enabled (see the patch file), this plugin
// mounts the gate adapters (mock + OneBot/QQ) and the bridge that turns inbound
// chat messages into per-chat dsh agents shaped by a per-channel profile.
//
// The driving pattern mirrors @deepseek-ai/dsh-headless: create an agent
// through the core registry (`ctx.agents`), followup a user message, wait for
// quiescence, and read the assistant text back from the session log. Unlike
// headless, the bridge keeps agents alive per chat so multi-turn conversations
// retain context.

import z from '@deepseek-ai/schemastery';
import { Bridge } from './bridge.js';

/** Stable Cordis plugin name (row id in the bundle patch). */
export const name = 'dsh-digital-buddy';

/**
 * Core services the bridge needs before it can drive turns. `loader` is
 * awaited at start so the whole tree is mounted before the first message.
 */
export const inject = ['agentDefaultModel', 'agents', 'sessions', 'loader'];

/** One agent "shape": persona + optional preset/model/tool mask. */
const profileSchema = z.object({
  /** Persona prose rendered as the agent's system-prompt persona section. */
  persona: z.string().default(''),
  /** Optional dsh agent preset id to mount for this channel. */
  preset: z.string().default(''),
  /** Optional model provider override (empty = deployment/agent default). */
  provider: z.string().default(''),
  /** Optional model override (empty = deployment/agent default). */
  model: z.string().default(''),
  /** Optional prefix prepended to every inbound user message. */
  instructionPrefix: z.string().default(''),
  /** Optional tool mask for this channel. Empty lists mean "no restriction". */
  tools: z.object({
    allow: z.array(z.string()).default([]),
    deny: z.array(z.string()).default([])
  }).default({})
});

/** Configuration schema (validated by the Cordis loader). */
export const Config = z.object({
  /** Master switch: when false the whole companion stays dormant. */
  enabled: z.boolean().default(true),
  adapters: z.object({
    /** Test-only adapter: stdin + local HTTP endpoint. */
    mock: z.object({
      enabled: z.boolean().default(false),
      /** Optional fixed HTTP port for the mock endpoint (0 = ephemeral). */
      port: z.number().default(0)
    }).default({}),
    /** QQ adapter speaking OneBot v11 over reverse WebSocket (NapCat/Lagrange). */
    onebot: z.object({
      enabled: z.boolean().default(false),
      /** Bind host for the reverse-WebSocket server. */
      host: z.string().default('0.0.0.0'),
      /** Bind port for the reverse-WebSocket server. */
      port: z.number().default(6700),
      /** Optional access token the OneBot client must send (Authorization). */
      accessToken: z.string().role('secret').default(''),
      /** QQ user ids allowed to talk to the bot; empty = everyone. */
      allowedUserIds: z.array(z.string()).default([])
    }).default({})
  }).default({}),
  agent: z.object({
    /** Working directory for agent sessions (defaults to the dsh process cwd). */
    cwd: z.string().default(''),
    /** Fallback provider/model/preset when a profile does not set its own. */
    provider: z.string().default(''),
    model: z.string().default(''),
    preset: z.string().default(''),
    /** Maximum chars per outbound message; longer replies are split. */
    maxMessageLength: z.number().default(4000),
    /** Idle ms before a chat's agent is disposed (memory reclamation). 0 = never. */
    idleTimeoutMs: z.number().default(30 * 60 * 1000),
    /** Fallback prefix attached to every user message. */
    instructionPrefix: z.string().default('')
  }).default({}),
  /** Named agent profiles. `default` is the fallback profile. */
  profiles: z.dict(profileSchema).default({}),
  /** Channel -> profile routing. */
  routing: z.object({
    /** Profile name used when no channel rule matches. */
    default: z.string().default('default'),
    /** `platform` or `platform:chatId` -> profile name. Exact chat wins. */
    channels: z.dict(z.string()).default({})
  }).default({})
});

/**
 * Mount the bridge. Configuration arrives already validated with defaults
 * applied by the Cordis loader.
 * @param ctx - plugin context carrying the core services.
 * @param config - validated bridge configuration.
 */
export function apply(ctx, config) {
  const entry = config ?? {};
  let bridge;

  const start = () => {
    if (entry.enabled === false) return;
    bridge = new Bridge(ctx, entry);
    // Start asynchronously; failures surface through the logger, not the boot
    // path, so a misconfigured adapter never bricks the profile.
    bridge.start().catch((error) => {
      ctx.logger?.warn?.(`dsh-digital-buddy: failed to start: ${error instanceof Error ? error.message : String(error)}`);
    });
  };

  ctx.on('dispose', () => {
    if (bridge !== undefined) bridge.stop();
  });
  start();
}
