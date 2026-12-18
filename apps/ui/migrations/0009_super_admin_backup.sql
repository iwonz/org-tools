-- Complete transfers always use the active Super Administrator role.
WITH withdrawn AS (
  DELETE FROM account_grants
  WHERE permission IN ('backup.create', 'backup.restore')
  RETURNING account_id
)
UPDATE sessions SET revoked_at = clock_timestamp()
WHERE revoked_at IS NULL AND account_id IN (SELECT account_id FROM withdrawn);

-- Role grants are already limited to the fixed Employee reads.
ALTER TABLE account_grants ADD CONSTRAINT no_delegated_transfers
  CHECK (permission NOT IN ('backup.create', 'backup.restore'));

UPDATE organization_documents SET security_revision = security_revision + 1;
