## 1. Session Policy

- [x] 1.1 Add one shared 31-day session lifetime policy and use it for persisted session expiry and cookie `Max-Age`.
- [x] 1.2 Remove the shorter sliding idle refresh while preserving last-seen tracking, active-account checks, CSRF, and explicit revocation.
- [x] 1.3 Add unit and browser assertions that the session policy and authentication cookie remain aligned at 31 days.

## 2. Existing Sessions and Documentation

- [x] 2.1 Add a checked forward-only migration that extends only valid, non-revoked sessions to 31 days from their original creation.
- [x] 2.2 Update authentication architecture and usage documentation to describe the fixed 31-day lifetime and unchanged revocation behavior.
- [x] 2.3 Audit the affected flow for user-visible strings, localization, validation errors, notifications, loading states, and empty states; confirm no catalog or screenshot change is required.

## 3. Validation and Delivery Evidence

- [x] 3.1 Run focused unit, type, format, and strict OpenSpec checks for the changed session policy, migration, specs, and documentation.
- [x] 3.2 Run Changed validation against `origin/main`, including affected migration/restart, runtime, browser smoke, build, and public-safety evidence.
- [x] 3.3 Run `git diff --check` and confirm screenshot inspection is not applicable because no visible UI changes are present.
