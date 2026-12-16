## Context

Contributors use synthetic examples in browser tests, unit tests, and screenshots. Readers can
encounter these examples independently of the running application.

## Goals / Non-Goals

Provide consistent defaults for public content and predictable checks for example email domains.
Runtime contact validation, account provisioning, storage, and export formats are out of scope.

## Decisions

- Document a single standard for independent open source contributions, including public Git
  attribution, screenshots, documentation, and examples. Keep required credits and public
  integration identifiers accurate.
- Scan literal email addresses in test sources and screenshot fixtures against the reserved
  example domain. Report paths only. The check reads local files once per test run and performs
  no writes, remote requests, or application work. A failure leaves all state intact.

## Risks / Trade-offs

A literal check cannot interpret rendered graphics or dynamically assembled strings. Contributors
review both the content and metadata of public materials before publication.
