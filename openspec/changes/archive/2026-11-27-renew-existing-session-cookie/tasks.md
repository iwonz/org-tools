## 1. Bounded Cookie Renewal

- [x] 1.1 Add failing unit coverage for staging a cookie with only the persisted session lifetime remaining and for preserving an explicit clearing cookie.
- [x] 1.2 Carry the authenticated session expiration through the server-only session type and stage bounded renewal in the shared request context.
- [x] 1.3 Attach staged renewal centrally to successful authenticated responses without overriding route-owned cookie headers.

## 2. Runtime Evidence and Documentation

- [x] 2.1 Add browser evidence that an older cookie is reissued after successful authentication without extending the fixed server expiration.
- [x] 2.2 Update authentication architecture and usage documentation to explain bounded renewal of already-issued cookies.
- [x] 2.3 Audit user-visible strings, localization, errors, notifications, loading states, and empty states; confirm no catalog or screenshot update is required.

## 3. Validation and Delivery

- [x] 3.1 Run focused unit, type, format, browser, and strict OpenSpec checks.
- [x] 3.2 Run Changed validation against `origin/main`, including affected runtime, browser, build, and public-safety evidence.
- [x] 3.3 Run `git diff --check` and confirm screenshot inspection is not applicable because no visible UI changes are present.
