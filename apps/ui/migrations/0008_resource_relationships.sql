-- Resolve role readers against the old assignments before retiring their roles.
UPDATE resource_policies AS policy
SET read_audience = jsonb_build_object(
    'subjects', CASE
      WHEN (read_audience->>'allAuthenticated')::boolean THEN
        CASE resource_kind
          WHEN 'view' THEN ARRAY['everyone']
          WHEN 'unit' THEN ARRAY['member','manager','colleague']
          WHEN 'staffingSlot' THEN ARRAY['member','manager','colleague']
          ELSE ARRAY['self','manager','colleague']
        END
      ELSE array_remove(ARRAY[
        CASE WHEN resource_kind IN ('employeeField','tag')
          AND read_audience->'relations' ? 'self' THEN 'self' END,
        CASE WHEN resource_kind <> 'view'
          AND read_audience->'relations' ?| ARRAY['managedDirect','managedSubtree']
          THEN 'manager' END
      ], NULL)
    END,
    'userIds', ARRAY(
      SELECT jsonb_array_elements_text(policy.read_audience->'userIds')
      UNION
      SELECT id::text FROM accounts
      WHERE policy.read_audience->'roleIds' ? role_id::text
      ORDER BY 1
    )
  ),
  write_audience = '{"subjects":[],"userIds":[]}'::jsonb,
  updated_at = clock_timestamp();

UPDATE accounts SET role_id = '00000000-0000-4000-8000-000000000002',
  updated_at = clock_timestamp()
WHERE role_id NOT IN ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');

DELETE FROM roles WHERE system_key IS NULL OR system_key = 'manager';
ALTER TABLE roles ALTER COLUMN system_key SET NOT NULL,
  ADD CONSTRAINT fixed_role_id CHECK (
    (id = '00000000-0000-4000-8000-000000000001' AND system_key = 'superAdmin') OR
    (id = '00000000-0000-4000-8000-000000000002' AND system_key = 'employee')
  );
UPDATE roles SET name = 'Employee' WHERE system_key = 'employee';
DELETE FROM role_grants;
INSERT INTO role_grants (role_id, permission, scope)
SELECT id, permission::permission_name, 'all'
FROM roles CROSS JOIN unnest(ARRAY['employee.read','unit.read','editor.system.read','view.read','calendar.read']) AS permission
WHERE system_key = 'employee';
ALTER TABLE role_grants ADD CONSTRAINT fixed_read_grants CHECK (
  role_id = '00000000-0000-4000-8000-000000000002' AND scope = 'all' AND
  permission IN ('employee.read','unit.read','editor.system.read','view.read','calendar.read')
);

UPDATE sessions SET revoked_at = clock_timestamp() WHERE revoked_at IS NULL;
UPDATE organization_documents SET security_revision = security_revision + 1;
