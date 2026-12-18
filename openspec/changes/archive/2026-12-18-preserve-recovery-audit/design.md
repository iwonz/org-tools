## Context

Restoring an earlier snapshot replaces recent administrative history and loses the initiating account. Local recovery currently installs a permanent credential, contrary to the temporary password workflow.

## Goals / Non-Goals

Keep a separate append-only PostgreSQL journal for local administrative actions. Merge it into Audit with stable pagination. Generate a temporary password at the terminal and require its replacement at sign-in.

A forward migration retains existing administrative events. Backups continue to require a matching schema and exclude the local journal. No remote storage, retention job or change to ordinary password bounds.

## Decisions

Keep the journal outside the replaceable tables with no account foreign key. Mirror administrative inserts atomically, avoiding triggers on imported rows. Record successful Restore and operator recovery directly in the journal, and grant the application only insert and select. A shared view prefers local IDs for every filter and cursor. Use the original UUID when the directory no longer knows an actor.
Generate the password with the system random source and store an Argon2id hash. Commit the account update, session revocation, local audit and security revision before writing once to the trusted TTY.

## Risks / Trade-offs

Journal storage grows with administrative use. The journal protects against snapshot replacement, not a database owner. If terminal output is interrupted after commit, an operator can repeat recovery.
