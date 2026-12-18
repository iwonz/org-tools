-- Preserve the original actor UUID independently of the replaceable account directory.
CREATE TABLE installation_audit (
  LIKE audit_events INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES
);

CREATE FUNCTION is_administrative_event(action_name text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT split_part(action_name, '.', 1) IN ('user', 'role', 'policy', 'provider', 'backup')
    OR action_name IN (
      'auth.setup', 'auth.super-admin.recovery', 'registration.policy',
      'registration.approve', 'registration.reject', 'api.post./api/admin', 'api.post./api/backup'
    )
$$;

INSERT INTO installation_audit
SELECT * FROM audit_events WHERE is_administrative_event(action);

CREATE VIEW audit_history AS
SELECT * FROM installation_audit
UNION ALL
SELECT e.* FROM audit_events e
WHERE NOT EXISTS (SELECT 1 FROM installation_audit local_event WHERE local_event.id = e.id);
