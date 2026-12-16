## Context

The original account row has either a password or one provider subject. The application permits one role, a single Employee and session-bound CSRF. A login redirect must never silently convert an existing email into a new credential.

## Goals / Non-Goals

Support password and multiple independent OIDC credentials on a single profile, preserving registration review, administrator-assigned roles and recovery. Guide administrators and users in separate dialogs. Exclude merging profiles, arbitrary remote icons and background discovery.

## Decisions

- Move issuer-bound subjects to indexed account identities, unique by provider and subject and by account and provider. Always activate new registrations as Employees. Remove group settings and roles from pending requests. Preserve existing roles and grants and allow only Super Administrators to change them. Require a password before promotion to Super Administrator so local recovery remains possible. Preserve password hashes and the existing provider-only login path. Permit an initial password only from a recent login.
- Require an authenticated CSRF-checked request and password confirmation before connecting or disconnecting a provider. Bind the single-use flow to the initiating session and browser, recheck account and provider state at completion and require the same verified email. Lock the policy and account, retain a usable credential, audit and revoke other sessions atomically. Cancellation grants no access.
- Reuse the OIDC library and dialog components. Store a preset key for local logos, issuer and claim guidance, and Logto signing support. Use subject-bound UserInfo when a provider requires it. Never return external subjects or client secrets to the profile. Load the list only on demand.
- Back up links and preset keys with validated uniqueness and ownership. Restore providers disabled and omit credentials, sessions and flows. The checked forward migration copies old subjects before removing the old column. A deferred foreign key protects the sole identity of a passwordless profile until the owner sets a password. All providers can then be disconnected independently.

## Risks / Trade-offs

Additional identities grant access to the same account, including direct grants. Trust only approved providers. Disabling a sign-in method does not deactivate a profile. Administrators must deactivate accounts to block all access. Backups require a matching schema.
