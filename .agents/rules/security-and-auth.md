---
trigger: model_decision
description: "Apply when implementing auth, RBAC, tenancy, secrets, external HTTP/SSRF, file paths, or concurrent state mutations."
---

# Security, Credential Hygiene & Concurrency Rules

1. **Zero Secret Leaks**: Never hardcode API keys, tokens, passwords, signing secrets, or private keys in source, tests, defaults, or client bundles (Flutter `--dart-define` values in binaries are extractable—keep server secrets on backend). Never log, return in errors, or pass secrets in URL query strings or CLI args; redact with `<REDACTED>`.
2. **Object-Level Auth (Zero BOLA/IDOR)**: Enforce authenticated `tenant_id`/owner scoping directly in data queries (`WHERE id = $1 AND tenant_id = $2`) on every read/write/delete. Never trust client-supplied owner/tenant IDs.
3. **Fail-Closed Auth & RBAC**: Reject (`401`/`403`) whenever identity, token signature, expiry, or required scope is missing, malformed, or ambiguous.
4. **Constant-Time Secret Comparison**: Compare HMACs, webhook signatures, API keys, and reset tokens via constant-time comparators (`crypto.timingSafeEqual` in Node after fixed-length SHA-256 pre-hash, `hmac.compare_digest` in Python, `hmac.Equal` in Go, `subtle.ConstantTimeCompare`). Never use `===`/`==`; note WebCrypto `subtle` has no `timingSafeEqual`.
5. **Strict Parsing**: Parse untrusted payloads with strict schemas rejecting unknown fields and `__proto__`/`constructor`/`prototype` keys.
6. **Atomic Mutations & Fencing**: Use atomic conditional updates (`UPDATE ... WHERE id = $1 AND version = $2` or `SELECT ... FOR UPDATE`). Pair distributed locks with monotonic fencing tokens verified by storage.
7. **SSRF & DNS-Rebinding Defense**: Allowlist `https` and approved hosts, resolve DNS once and pin the validated IP, block all non-global IPv4/IPv6 ranges (`0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `224.0.0.0/4`, `240.0.0.0/4`, `::/128`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:0:0/96`, `64:ff9b::/96`, `2002::/16`, and decimal/octal/hex IP encodings), and revalidate every redirect hop.
8. **Path Traversal & Canonicalization**: Percent-decode, reject `\0`, canonicalize, resolve symlinks (`realpath`), and verify `resolved === base || resolved.startsWith(base + path.sep)` (case-insensitively on Windows/macOS).
