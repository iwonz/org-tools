## Context

The authenticated PostgreSQL server is the only product runtime. A visitor should understand the tool before downloading it. The existing screenshot manifest supplies reviewed, fictional product data.

## Goals / Non-Goals

Give visitors an immediate visual overview, discoverable screenshots, an installation path and links to documentation and source. Keep this separate from sign-in, organization data, user sessions and deployments. No demo credentials, analytics, remote assets or new packages.

## Decisions

- Share an original organization chart illustration and the existing logo across the README and site. Present a compact dark layout with a guided image gallery, keyboard controls and a local installation guide. Keep essential navigation and installation usable without scripts.
- Copy an explicit list of static files into a new directory. Use relative asset paths and deploy only that directory on GitHub Pages. Restrict deployment permissions to the main branch deployment job and leave CI, Release and Container intact.
- Verify the artifact, internal references, featured figures, navigation, responsive layout and keyboard interaction. Retain the existing check that the authenticated app cannot be statically exported.
- Budget up to four workers for Vitest when it runs alongside TypeScript, Knip and the other Fast checks. Repeated timeouts affected different tests under concurrent load. All 690 tests passed with four workers. Keep default settings for small hosts, standalone tests and individual test timeouts.

## Risks / Trade-offs

The tour depends on maintained filenames. Fail checks on missing assets and compare public content after deployment. Static images can become outdated, so publish site changes when the gallery or shared logo changes. Disable Pages delivery to roll back independently of the server.
