import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const legacyGroups = JSON.parse(readFileSync(new URL('./legacy-hook-groups.json', import.meta.url), 'utf8'));

function hookFingerprint(group) {
  const normalized = JSON.stringify(group, (key, value) => {
    if (key === 'enabled' || key === 'timeout') return undefined;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map((name) => [name, value[name]]));
  });
  return createHash('sha256').update(normalized).digest('hex');
}

export function managedHookStatus(name, current, upstream) {
  if (!current || typeof current !== 'object' || Array.isArray(current)) return 'invalid';
  if (Object.hasOwn(current, 'enabled') && typeof current.enabled !== 'boolean') return 'invalid';
  const event = Object.keys(upstream).find((key) => key !== 'enabled');
  const groups = current[event];
  if (!Array.isArray(groups) || !groups.length) return 'invalid';
  const handlers = event.endsWith('ToolUse')
    ? groups.flatMap((group) => Array.isArray(group?.hooks) ? group.hooks : [null])
    : groups;
  if (!handlers.length || handlers.some((handler) => !handler || typeof handler.command !== 'string'
      || !handler.command.trim() || (handler.timeout !== undefined && (!Number.isInteger(handler.timeout) || handler.timeout <= 0)))) {
    return 'invalid';
  }
  const fingerprint = hookFingerprint(current);
  if (fingerprint === hookFingerprint(upstream)) return 'current';
  return legacyGroups[name]?.includes(fingerprint) ? 'legacy' : 'custom';
}

export function migrateHookGroup(current, upstream) {
  const next = structuredClone(upstream);
  if (typeof current?.enabled === 'boolean') next.enabled = current.enabled;
  const event = Object.keys(next).find((key) => key !== 'enabled');
  const previous = current?.[event]?.[0];
  const matchGroup = next[event][0];
  const existingHandler = matchGroup.hooks ? previous?.hooks?.[0] : previous;
  const nextHandler = matchGroup.hooks?.[0] ?? matchGroup;
  if (Number.isInteger(existingHandler?.timeout) && existingHandler.timeout > 0) {
    nextHandler.timeout = existingHandler.timeout;
  }
  return next;
}
