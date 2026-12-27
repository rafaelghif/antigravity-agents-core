---
trigger: glob
globs: "*.test.*, *.spec.*, **/*.test.*, **/*.spec.*, **/*_test.dart, **/*_test.go, **/*_test.py, **/test_*.py, **/*Test.kt, **/*Test.java, **/*Tests.swift, **/test/**, **/tests/**, **/integration_test/**, **/__tests__/**, **/fixtures/**, **/mocks/**"
description: "Public-seam testing, hermetic isolation, boundary coverage, and anti-test-tampering."
---

# Testing Rules (Multi-Language)

1. **Public Seams Only**: Assert observable behavior at public interfaces (HTTP routes, CLI commands, exported functions/use-cases, rendered widgets/DOM via semantic locators or `find.byType`/`find.text`). Never test private methods or internal call counts.
2. **Hermetic & Deterministic**: Zero shared mutable state across tests (unique IDs/tenants, fresh DI/ProviderScope). Ban wall-clock `sleep`; use fake timers/clocks (`fakeTimers`, `fake_async`, bounded `pumpAndSettle`).
3. **Outer-Boundary Doubles Only**: Never mock/stub the SUT. Restrict fakes/mocks (`mocktail`, `vi.fn`, HTTP fakes) strictly to outer I/O boundaries (network, DB, clock, device plugins).
4. **Coverage Floor**: Happy path, `N-1`/`N`/`N+1` boundaries, empty/null/malformed/max-length inputs, unauthorized/cross-tenant (`401`/`403`/`404`, zero leakage), duplicate idempotency keys (if mutating), and external failure/timeout.
5. **Mutation Falsifiability**: Removing or inverting a core domain rule or auth check must break at least one test.
6. **Anti-Test-Tampering & Verification**:
   - Fix production code when tests fail—never weaken assertions, catch assertion failures, add skip directives (`.skip`, `.only`, `xit`, Dart `skip: true`, `@pytest.mark.skip`, `t.Skip()`, `@Ignore`), or write tautologies (`expect(true).toBe(true)`, `assert.ok(true)`).
   - If a test genuinely contradicts an updated spec, stop, cite `file:line`, and ask via `ask_question`.
   - Run the real suite (`npm test` / `flutter test` / `dart test` / `go test ./...` / `pytest` / `cargo test`) once after the final edit (`exit 0`).

Count Red only for a failure at the intended public assertion. For high-risk behavior show a disposable counterexample fails and an internal rename passes unchanged tests.
