## Context

The Node 26 slim image contains npm but has no bundled Corepack or pnpm. Building the existing
toolbox and runtime therefore stops before dependencies can be installed.

## Goals / Non-Goals

Keep the supported dependency graph reproducible without changing user data or weakening checks.

## Decisions

Read the exact pnpm version from package.json. Use npm from the base image to install it with
lifecycle scripts disabled, verify the resolved version and retain frozen workspace installation.
The runtime stage starts from a fresh Node image without build tools or build credentials.

## Risks / Trade-offs

A missing release or unavailable registry stops the build before deployment. Check both Node
stages, development startup, native modules, migration, authenticated browser access and restart.
