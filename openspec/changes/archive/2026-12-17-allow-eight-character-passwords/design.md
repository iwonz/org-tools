## Context

The hash helper, recovery command, HTML controls and administrator confirmation buttons each have a copy of the minimum. Backup and Restore take both a current account password and an independent encryption passphrase.

## Goals / Non-Goals

Accept 8–128 Unicode code points everywhere an account password is set and allow those passwords in all confirmation flows. Keep the separate backup rule, authentication responses, generated passwords and session lifecycle.

## Decisions

Use a small shared module for account bounds and length validation. The application and Node recovery command can both import it without loading server or browser dependencies. Check the authoritative code point count before hashing or changing credentials. Invalid input leaves the account and sessions unchanged. Verification of existing hashes continues through Argon2id.

Use native input constraints with a Unicode pattern for forms because HTML minimum length counts UTF-16 units. Derive confirmation button availability from the same bounds. Keep the passphrase validation independent. No additional network calls, database queries, logs or storage are needed.

## Risks / Trade-offs

Users can select shorter passwords. Retain the existing password hashing parameters, login throttling and upper limit. Count supplementary characters correctly and test the exact boundaries.

## Migration Plan

Deploy the application and recovery command together. No database work or password resets are needed. Reverting to a stricter client would block shorter passwords in old forms.
