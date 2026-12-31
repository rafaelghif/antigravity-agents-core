const path = require('node:path');

const KiB = 1024;
const deny = (reason) => ({ decision: 'deny', reason: `Guard fail-closed: ${reason}` });
const guardDecisions = new Set(['allow', 'ask', 'force_ask', 'deny']);
const handlers = {
  session: {
    run: (event) => require('./session-start.cjs').buildSessionStart(event),
    failed: () => ({ injectSteps: [] }),
  },
  git: {
    run: (event) => require('./git-guard.cjs')(event),
    guard: true,
    failed: deny,
  },
  write: {
    limit: 2 * KiB * KiB,
    run(event) {
      const policy = require('./policy-rules.cjs');
      const start = Date.now();
      const { decision, reason, rule } = policy.evaluateWriteGuard(event);
      policy.appendAuditLog(policy.resolveWriteRoot(event), {
        hook: 'production-no-mock-guard', decision, rule, durationMs: Date.now() - start,
        conversationId: event.conversationId,
      });
      return decision === 'allow' ? { decision } : { decision, reason };
    },
    guard: true,
    failed: deny,
  },
  output: {
    limit: 4 * KiB * KiB,
    run: (event) => require('./post-command.cjs').processPostCommand(event),
    failed: () => ({}),
    oversized: () => ({
      overwriteResult: '[AAC Output Filter] Command output exceeded the 4 MB guard limit. Narrow the command output and retry.',
    }),
  },
  edit: {
    run: (event) => require('./post-edit.cjs').processPostEdit(event),
    failed: () => ({}),
  },
  stop: {
    run: (event) => require('./stop-quality.cjs')(event),
    failed: () => ({
      decision: 'continue',
      reason: 'Quality Gate Sensor Failed: verification incomplete or unavailable. Run required checks directly.',
    }),
  },
};

async function runHook(name) {
  if (!Object.hasOwn(handlers, name)) {
    process.stderr.write('Unknown AAC hook handler.\n');
    process.exitCode = 1;
    return;
  }
  const { run, guard, failed, oversized = failed, limit = 256 * KiB } = handlers[name];
  let result;
  try {
    let length = 0;
    const parts = [];
    for await (const chunk of process.stdin) {
      length += chunk.length;
      if (length <= limit) parts.push(chunk);
    }
    if (length > limit) {
      result = oversized('payload exceeded limit.');
    } else {
      const event = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error('Invalid hook event');
      if (event.cwd === undefined) event.cwd = path.dirname(__dirname);
      // Legacy callers omit workspacePaths. Preserve an explicit empty mount list.
      if (event.workspacePaths === undefined) event.workspacePaths = [path.dirname(__dirname)];
      const args = event.toolCall?.args ?? event.tool_input;
      result = guard && (!args || typeof args !== 'object' || Array.isArray(args))
        ? failed('missing or invalid tool arguments.')
        : await run(event);
      if (guard && !guardDecisions.has(result?.decision)) result = failed('invalid policy decision.');
    }
  } catch {
    result = failed('could not read the event or load the installed handler.');
  }
  process.stdout.write(JSON.stringify(result) + '\n');
}

module.exports = runHook;
if (require.main === module) void runHook(process.argv[2]);
