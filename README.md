<div align="center">

<h1>
  <a href="https://iwonz.github.io/org-tools/"><img src="apps/ui/public/favicon.svg" alt="" width="64" height="64"></a><br>
  Org Tools
</h1>

**A self-hosted org chart and employee directory for teams that want to keep their data in-house.**

[![Website · Org Tools](docs/landing/website.svg)](https://iwonz.github.io/org-tools/)
[![GHCR · Docker](docs/landing/package.svg)](https://github.com/iwonz/org-tools/pkgs/container/org-tools)
[![License · MIT](docs/landing/license.svg)](LICENSE)

<a href="https://iwonz.github.io/org-tools/"><img src="docs/landing/overview.svg" alt="Org Tools editor illustration with three teams, nine people and a staffing slot for a product analyst" width="960"></a>

[Overview](#overview) · [Quick start](#quick-start) · [Features](#features) · [Screenshots](#screenshots) · [Operations](#operations) · [Contributing](#contributing)

</div>

## Overview

Who runs the platform team? Where would a new hire fit? What would a different reporting structure look like?

Org Tools connects a searchable directory to a visual editor. Keep the current structure in the system view and explore a reorganization in a separate view. Both use the same employee profiles, so a change to a person's details carries across the charts.

One installation serves one organization. PostgreSQL holds the data on your infrastructure. The app has no telemetry or remote runtime assets.

**[Take the product tour](https://iwonz.github.io/org-tools/)** · [Read the guide](docs/usage.md) · [Latest release](https://github.com/iwonz/org-tools/releases/latest)

## Quick start

Install Git and Docker with Compose, then run

```sh
git clone https://github.com/iwonz/org-tools.git
cd org-tools
./bin/org-tools env init
./bin/org-tools up
```

Open [localhost:3000](http://localhost:3000), enter the setup token from the generated `.env` and create the first Super Administrator. Keep `.env` private. The launcher stores PostgreSQL data and encrypted recovery backups outside the checkout under `~/.org-tools` by default.

For a public deployment, set `ORG_TOOLS_PUBLIC_ORIGIN` to the exact HTTPS origin and terminate TLS at a reverse proxy. The default host binding is `127.0.0.1`. For Docker Run, use `./bin/org-tools docker-run` with the same initialized environment and external storage.

[First account and setup](docs/usage.md#start-and-first-account) · [Sign-in methods](docs/usage.md#sign-in-methods) · [Deployment architecture](docs/architecture.md)

## Features

| Task | What you can do |
| --- | --- |
| [Map your organization](docs/usage.md#units-and-editor) | Arrange teams on a canvas, show reporting lines and annotate changes with notes, arrows and stickers. |
| [Plan headcount](docs/usage.md#units-and-editor) | Copy a view, move teams and add staffing slots without creating placeholder employees. |
| [Find a colleague](docs/usage.md#employees-and-model) | Search employee profiles, add custom fields and filter by team or tag. |
| [Import employees](docs/usage.md#import-employees-from-json) | Map JSON keys, check for duplicates and review selected additions and edits before saving. |
| [Follow important dates](docs/usage.md#calendar-and-data-download) | See birthdays and dated tags on a shared calendar. |
| [Control access](docs/usage.md#access) | Set permissions by relationship or person, link multiple OIDC providers, review registrations and inspect the audit log. |
| [Share the right details](docs/usage.md#calendar-and-data-download) | Export a chart as PNG or download JSON and template text with the same visibility rules as the app. |

The interface includes six languages, right-to-left Arabic and light and dark themes.

## Screenshots

| Sign in | Administration | Theme |
| :---: | :---: | :---: |
| [![Account sign in](docs/screenshots/demo-authentication.png)](docs/screenshots/demo-authentication.png) | [![Administration users](docs/screenshots/demo-administration.png)](docs/screenshots/demo-administration.png) | [![Theme selector](docs/screenshots/demo-theme.png)](docs/screenshots/demo-theme.png) |
| Language | Units | Employees |
| [![Language selector](docs/screenshots/demo-language.png)](docs/screenshots/demo-language.png) | [![Unit hierarchy](docs/screenshots/demo-teams.png)](docs/screenshots/demo-teams.png) | [![Employee catalog](docs/screenshots/demo-employees.png)](docs/screenshots/demo-employees.png) |
| Editor | Calendar | Data Download |
| [![Visual Editor](docs/screenshots/demo-editor.png)](docs/screenshots/demo-editor.png) | [![Calendar](docs/screenshots/demo-calendar.png)](docs/screenshots/demo-calendar.png) | [![Authorized Download](docs/screenshots/demo-download.png)](docs/screenshots/demo-download.png) |

[Browse all 56 screenshots](docs/screenshots.md) with fictional data.

## Operations

- **Manage the stack.** Run `./bin/org-tools logs` to follow logs or `./bin/org-tools down` to stop services while retaining your data.
- **Back up and restore.** Use [Administration → Backup and Restore](docs/usage.md#backup-and-restore) to create an encrypted backup. Restore validates the archive, saves a recovery backup and revokes active sessions.
- **Update Org Tools.** Back up first. Select a [published image](https://github.com/iwonz/org-tools/pkgs/container/org-tools) in `ORG_TOOLS_IMAGE` or pull the current tag, then run `./bin/org-tools up`. Migrations finish before startup. Stable images support `linux/amd64` and `linux/arm64`.
- **Upgrade PostgreSQL.** Before changing major versions, make both an application backup and a PostgreSQL-native backup. Stop the stack and follow the supported major upgrade procedure. Never copy a live data directory across major versions.

[Operations and password recovery](docs/usage.md#operations) · [Privacy](docs/privacy.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md)

## Contributing

Read the [contributor guide](CONTRIBUTING.md) and install [just](https://github.com/casey/just#installation) alongside Docker and Git. For a fresh development checkout, run `just init` once, then `just dev -d`. Use `just fast` for local checks and `just down` to stop the stack. JavaScript tooling runs inside Compose.

[Architecture](docs/architecture.md) · [Validation](docs/validation.md) · [Performance](docs/performance.md) · [Report an issue](https://github.com/iwonz/org-tools/issues) · [MIT license](LICENSE)
