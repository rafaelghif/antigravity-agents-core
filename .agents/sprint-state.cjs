const MAX_SPRINT_STATE_BYTES = 1024 * 1024;

function normalizeTicketId(raw) {
  const id = String(raw ?? '').trim().replace(/^#/, '');
  return /^\d+$/.test(id) ? id.replace(/^0+(?=\d)/, '') : id;
}

function hasExternalBlocker(raw) {
  const value = String(raw ?? '').replace(/`/g, '').trim();
  return Boolean(value) && !/^(?:none|null|n\/a|-)$/i.test(value);
}

function parseSprintState(raw) {
  if (Buffer.byteLength(raw) > MAX_SPRINT_STATE_BYTES) throw new Error('STATE.json exceeds the 1 MiB limit.');
  const state = JSON.parse(raw);
  if (!state || ![1, 2].includes(state.version) || !Array.isArray(state.tickets) || !Array.isArray(state.decisions)) {
    throw new Error('STATE.json must be a version 1 or 2 board with tickets and decisions arrays.');
  }
  return state;
}

function compareSprintLocks(baseline, candidate) {
  const errors = [];
  const keyBy = (items, key) => {
    const map = new Map();
    for (const item of items ?? []) {
      const id = key(item);
      if (map.has(id)) throw new Error('Duplicate ID in board lock comparison.');
      map.set(id, item);
    }
    return map;
  };
  const sameArray = (left, right, map = String) => !Array.isArray(left)
    || (Array.isArray(right) && JSON.stringify(left.map(map).sort()) === JSON.stringify(right.map(map).sort()));
  const decisions = keyBy(candidate?.decisions, (decision) => decision.id);
  const tickets = keyBy(candidate?.tickets, (ticket) => normalizeTicketId(ticket.id));
  for (const before of baseline.decisions.filter((entry) => entry?.locked)) {
    const after = decisions.get(before.id);
    if (after?.locked !== true || after.statement !== before.statement || after.rejected !== before.rejected
        || !sameArray(before.appliesTo, after.appliesTo, normalizeTicketId)) {
      errors.push(`Locked decision ${before.id} was modified, narrowed, unlocked, or deleted.`);
    }
  }
  for (const ticket of baseline.tickets) {
    const current = tickets.get(normalizeTicketId(ticket.id));
    const criteria = keyBy(current?.acceptance, (entry) => entry.id);
    for (const before of (ticket.acceptance ?? []).filter((entry) => entry?.locked)) {
      const after = criteria.get(before.id);
      if (after?.locked !== true || after.ears !== before.ears || !sameArray(before.decRefs, after.decRefs)) {
        errors.push(`Locked acceptance ${ticket.id}/${before.id} EARS statement or decRefs was modified, unlocked, or deleted.`);
      }
    }
  }
  return errors;
}

module.exports = { MAX_SPRINT_STATE_BYTES, normalizeTicketId, hasExternalBlocker, parseSprintState, compareSprintLocks };
