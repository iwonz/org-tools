## Outcome

Describe the result and link the OpenSpec change or explain why the editorial exception applies.

## Security, privacy, and performance

- [ ] Server permissions, scopes, and ACL protect every affected payload and mutation.
- [ ] Fixtures contain only synthetic data; no `.env`, credential, database, dump, backup, or local path is tracked.
- [ ] PostgreSQL migrations, projection caching, and large-collection behavior remain bounded.
- [ ] Documentation, locales, capability specs, DOM, and PNG behavior agree.

## Validation

- [ ] `just format && just lint`
- [ ] `just typecheck && just test`
- [ ] `just dev-check && just build && just test-browser`
- [ ] PostgreSQL migration/restart and Backup/Restore checks
- [ ] production image, bind storage, and `just public-check`
- [ ] `just spec-validate && git diff --check`
- [ ] 56 PNGs generated twice, hashes compared, every frame inspected
