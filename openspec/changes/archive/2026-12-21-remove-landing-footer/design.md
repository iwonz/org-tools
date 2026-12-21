## Context

The footer contains the only trigger for the installation dialog. Localization and clipboard handlers assume that dialog exists.

## Goals / Non-Goals

End the page at the gallery on all screen sizes. Preserve the header, gallery, keyboard controls, language and theme options. Leave the application and the installation procedure unchanged.

## Decisions

Remove the footer and dialog markup, icons, styling, event handlers and unused messages together so initialization never touches missing elements. The static builder can omit the two shared copy labels. This reduces the page payload and requires no new resources, storage or server operations.

## Risks / Trade-offs

Copying setup commands now requires opening the README. Verify that the existing links reach the repository and usage guide with scripts disabled. Check that the gallery still initializes in every locale and ends the page at narrow and wide widths.
