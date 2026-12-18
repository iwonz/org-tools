CREATE TABLE administrator_policy (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  require_factor BOOLEAN NOT NULL DEFAULT FALSE
);
INSERT INTO administrator_policy DEFAULT VALUES;

ALTER TABLE sessions ADD COLUMN factor_pending BOOLEAN NOT NULL DEFAULT FALSE;

-- These installation-local credentials never travel with the organization backup.
CREATE TABLE administrator_factors (
  account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  sealed_key TEXT NOT NULL,
  last_counter BIGINT,
  enrollment_session UUID REFERENCES sessions(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  CHECK ((last_counter IS NULL AND enrollment_session IS NOT NULL AND expires_at IS NOT NULL)
      OR (last_counter IS NOT NULL AND enrollment_session IS NULL AND expires_at IS NULL))
);
