## Context

The same service can expose only directories or also effective personnel history. The selected product name does not prove that every required field exists.

## Goals / Non-Goals

**Goals**

Read a small, documented set of metadata-driven projections. Distinguish people, their employment keys, employers and reporting units.

**Non-Goals**

No live-edition certification, generic query console or changes to employees.

## Decisions

Match exact standard wire identifiers from one server dictionary or the equivalent simulator aliases. Require a person key and employee key. A shared history shape can be used across editions without guessing an edition.

Reduce effective events in chronological order per employment, with explicit last-day semantics. Reject missing references and unknown or ambiguous history. Return incomplete directory capabilities separately.

Only the wire dictionary can contain external identifiers in the source language. Validate its shape separately and keep product strings in six catalogs.

## Risks / Trade-offs

Some vendors expose only composed labels, contact tables or different registers. Report limited coverage and reject unsafe assumptions. Test real installations separately.
