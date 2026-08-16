import type { Context } from '@deepseek-ai/cordis';

/** One agent "shape": persona + optional preset/model/tool mask. */
export interface ProfileConfig {
  /** Persona prose rendered as the agent's system-prompt persona section. */
  persona?: string;
  /** Optional dsh agent preset id. */
  preset?: string;
  /** Optional model provider override. */
  provider?: string;
  /** Optional model override. */
  model?: string;
  /** Optional prefix prepended to every inbound user message. */
  instructionPrefix?: string;
  /** Optional tool mask. Empty lists mean "no restriction". */
  tools?: {
    allow?: string[];
    deny?: string[];
  };
}

export interface MockAdapterConfig {
  enabled?: boolean;
  /** Mock HTTP port (0 = ephemeral). */
  port?: number;
}

export interface OneBotAdapterConfig {
  enabled?: boolean;
  /** Reverse-WebSocket server bind host. */
  host?: string;
  /** Reverse-WebSocket server port. */
  port?: number;
  /** Optional shared secret (Authorization: Bearer <token>). */
  accessToken?: string;
  /** Allowed QQ ids; empty = everyone. */
  allowedUserIds?: string[];
}

export interface AgentConfig {
  /** Agent session cwd; empty = dsh process cwd. */
  cwd?: string;
  /** Fallback model provider. */
  provider?: string;
  /** Fallback model. */
  model?: string;
  /** Fallback agent preset id. */
  preset?: string;
  /** Max chars per outbound message. */
  maxMessageLength?: number;
  /** Idle ms before a chat's agent is disposed (0 = never). */
  idleTimeoutMs?: number;
  /** Fallback message prefix. */
  instructionPrefix?: string;
}

export interface RoutingConfig {
  /** Profile name when no channel rule matches. */
  default?: string;
  /** `platform` or `platform:chatId` -> profile name. */
  channels?: Record<string, string>;
}

export interface Config {
  /** Master switch. */
  enabled?: boolean;
  adapters?: {
    mock?: MockAdapterConfig;
    onebot?: OneBotAdapterConfig;
  };
  agent?: AgentConfig;
  /** Named agent shapes. */
  profiles?: Record<string, ProfileConfig>;
  routing?: RoutingConfig;
}

export const name: string;
export const inject: string[];
export const Config: unknown;
export function apply(ctx: Context, config: Config): void;
