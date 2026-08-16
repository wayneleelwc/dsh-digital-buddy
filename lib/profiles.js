// Agent-profile orchestration — the "agent layer" of dsh-digital-buddy.
//
// A profile is one *shape* of agent: its persona (system prompt), optional dsh
// agent preset, optional model override, and an optional tool allow/deny mask.
// The routing table maps a message's channel (`platform` or `platform:chatId`)
// to a profile, so the same harness can present a different companion to a
// work group than to a casual chat — without hardcoding any channel logic.
//
// These functions are pure so they can be unit-tested in isolation.

/** Profile name used when routing matches nothing. */
export const DEFAULT_PROFILE_NAME = 'default';

/**
 * Merge a raw profile (from config) with defaults into a complete profile.
 * @param name - profile key from the `profiles` config map.
 * @param profile - raw profile value; may be undefined.
 * @returns a normalized profile with every field present.
 */
export function normalizeProfile(name, profile) {
  return {
    name,
    persona: typeof profile?.persona === 'string' ? profile.persona : '',
    preset: typeof profile?.preset === 'string' ? profile.preset : '',
    provider: typeof profile?.provider === 'string' ? profile.provider : '',
    model: typeof profile?.model === 'string' ? profile.model : '',
    instructionPrefix: typeof profile?.instructionPrefix === 'string' ? profile.instructionPrefix : '',
    tools: {
      allow: Array.isArray(profile?.tools?.allow) && profile.tools.allow.length > 0 ? profile.tools.allow : undefined,
      deny: Array.isArray(profile?.tools?.deny) && profile.tools.deny.length > 0 ? profile.tools.deny : undefined,
    },
  };
}

/**
 * Resolve the profile name for a message.
 *
 * Match priority: `platform:chatId` (exact chat), then `platform` (every chat
 * on that platform), then `routing.default`, then `'default'`.
 *
 * @param routing - `{ default?, channels? }` from config.
 * @param platform - adapter platform id (e.g. `onebot`, `mock`).
 * @param chatId - platform-scoped chat id (e.g. a QQ group number).
 * @returns a profile name string.
 */
export function resolveProfileName(routing, platform, chatId) {
  const channels = routing?.channels ?? {};
  const exact = channels[`${platform}:${chatId}`];
  if (typeof exact === 'string' && exact !== '') return exact;
  const byPlatform = channels[platform];
  if (typeof byPlatform === 'string' && byPlatform !== '') return byPlatform;
  const fallback = routing?.default;
  if (typeof fallback === 'string' && fallback !== '') return fallback;
  return DEFAULT_PROFILE_NAME;
}

/**
 * Resolve the complete profile for a message, falling back to the `default`
 * profile when the routed profile is absent.
 *
 * @param routing - routing config.
 * @param profiles - `{ [name]: Profile }` config map.
 * @param platform - adapter platform id.
 * @param chatId - platform-scoped chat id.
 * @returns a normalized profile.
 */
export function resolveProfile(routing, profiles, platform, chatId) {
  const name = resolveProfileName(routing, platform, chatId);
  const source = profiles?.[name] ?? profiles?.[DEFAULT_PROFILE_NAME] ?? {};
  return normalizeProfile(name, source);
}
