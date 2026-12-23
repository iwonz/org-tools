## Context

The existing import dialog lists input keys and hides writable custom destinations in a long menu. The shared reviewer resolves normalized email and identity, with optional username and phone. The database and organization validator still require unique nonempty email and a unique normalized identity tuple.

## Goals / Non-Goals

Show the entire employee model and let a Super Administrator choose matches for one review. Support typed custom values, partial updates, explainable skips and ambiguous alternatives. Do not persist rules, evaluate scripts, import generated values or change global identity constraints.

## Decisions

- Keep one source-to-field map, display its inverse beside each employee field, and show source samples and coverage. Separate built-ins and configured fields. Include read-only Templates, mark required fields and match unambiguous custom keys or names automatically.
- Keep the standard policy for existing clients. Explicit presets and customized rules use up to eight alternative groups of up to eight distinct fields each. Each group compares all its fields on one card. At least one group must have all nonempty inputs. A missing value disables only its own group. Zero and false are valid.
- Resolve dates, options, tag assignments and composite records through the field validators before comparing. Normalize human text, phone digits and unordered collections. Exclude photos and derived fields from rule choices. Use indexes of complete group values to avoid comparing every input with every employee.
- Resolve updates only from incoming rule values against the unchanged directory. An independent identity and email check rejects collisions with another card or earlier accepted row. Never use those constraints as fallback matches for an explicit rule. Reject multiple matching cards, repeated writes and stale previews.
- Strictly validate the command on the server, limit the size and shape of groups and reject missing or computed schema fields. Share the same matching implementation across preview and commit.

## Risks / Trade-offs

An excessively broad rule can match several cards. Show why a row cannot be selected and default to skipping existing cards. Discard drafts on close and disable invalid rules after a schema refresh. The visual builder uses alternatives of conjunctions so precedence is always explicit.
