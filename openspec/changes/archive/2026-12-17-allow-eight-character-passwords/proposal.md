## Why

Account holders should be able to choose an eight-character password and use it everywhere the product requests their current password. Separate length checks currently require at least 15 characters.

## What Changes

- Accept account passwords of 8 through 128 Unicode code points in setup, registration, initial password creation, replacement and local recovery.
- Align login, current-password confirmation, hints and translations with the same rule.
- Keep backup encryption passphrases at 15 through 128 code points. Leave temporary password generation, password hashing, rate limits, sessions and OIDC behavior unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions` covers the account password lifecycle and reauthentication.

## Impact

Existing passwords remain valid. This change permits shorter user-chosen passwords. There is no new data collection, migration, API shape, dependency, export change or forced reset.
