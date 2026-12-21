# Session Handoff

- **Task / ref**: <ticket or goal> · <branch>@<short SHA>
- **Git Working Tree Snapshot**: <clean or uncommitted files needed to resume>
- **State / evidence**: <phase, blocker if any, last verified command + exit code, review verdict or pending>

## Next-Session Read Budget

- **Read ONLY**: <active ticket and exact paths/sections required next>
- **Active Contract Delta**: <changed `path:symbol`, decision ID, or upstream evidence; omit if unchanged>
- **Environment & Toolchain Preconditions**: <changed runtime or config names; omit if unchanged>
- **Unblocked Ready Queue**: Run the board's `--resume` query as needed. The board owns current status.
- **Falsified Approaches**: <relevant dead end and reason; omit if none>
- **Next action**: <one concrete action, or complete>
