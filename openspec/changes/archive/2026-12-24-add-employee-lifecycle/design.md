## Context

A person can hold several jobs and later return. A reference can also disappear without evidence of termination.

## Goals / Non-Goals

**Goals**

Gate hires, transfers, returns and last-job closure by event-specific rules. Preserve past cards and decline unsafe actions.

**Non-Goals**

No user creation, privilege assignment or automatic reactivation. No inference of termination from missing data.

## Decisions

Store the accepted active job identifiers and assignment fingerprint with each source link. Use a fresh review for policy changes. Legacy schedules cannot acquire new authority without approval.

Require explicit dated termination for all previously known jobs. Never disable a Super Administrator. Reject self-enrollment for an ended binding.

Record decisions and account revocation together in PostgreSQL. Keep cards, assignments outside managed scope and all unrelated accounts intact.

## Risks / Trade-offs

Ambiguous histories need source correction. Rehires and cancellations keep accounts disabled until manually restored.
