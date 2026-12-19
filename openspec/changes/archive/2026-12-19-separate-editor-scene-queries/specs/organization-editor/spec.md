## ADDED Requirements

### Requirement: Editor queries and input lifetimes have distinct owners
The Editor tab SHALL compose display data, spatial queries, row interactions and keyboard subscriptions through the Editor feature entry. The extracted queries MUST preserve the visible scene and pinned offscreen targets while a gesture is in progress. Clipboard subscriptions MUST dispose their pending fallback timers on unmount.

#### Scenario: Query an active drag
- **WHEN** a selected Unit moves beyond the ordinary viewport query
- **THEN** it remains a render candidate until the gesture completes without storing preview geometry

#### Scenario: Leave during keyboard paste
- **WHEN** the Editor unmounts while a fallback paste is pending
- **THEN** no delayed paste is committed after disposal
