// OneBot v11 message helpers — pure functions, unit-testable without `ws`.

/** Extract plain text from a OneBot message (array of segments or CQ string). */
export function extractText(message) {
  if (typeof message === 'string') {
    return message.replace(/\[CQ:[^\]]*\]/g, '').trim();
  }
  if (Array.isArray(message)) {
    return message
      .filter((seg) => seg?.type === 'text')
      .map((seg) => seg?.data?.text ?? '')
      .join('')
      .trim();
  }
  return '';
}

/**
 * Whether a group message is addressed to the bot. True when there is no
 * mention at all, or a mention targets the bot itself or @all.
 * @param message - array-form OneBot message (string form cannot be inspected).
 * @param selfId - the bot's QQ id.
 */
export function isAddressedToSelf(message, selfId) {
  if (!Array.isArray(message)) return true;
  const ats = message.filter((seg) => seg?.type === 'at');
  if (ats.length === 0) return true;
  return ats.some((seg) => String(seg?.data?.qq) === String(selfId) || seg?.data?.qq === 'all');
}
