CREATE TABLE registration_policy (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  manual BOOLEAN NOT NULL DEFAULT FALSE,
  approval BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO registration_policy DEFAULT VALUES;

CREATE TABLE oidc_providers (
  id UUID PRIMARY KEY,
  issuer TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  client_id TEXT NOT NULL,
  client_secret TEXT,
  groups_claim TEXT NOT NULL,
  scopes TEXT NOT NULL,
  rules JSONB NOT NULL CHECK (jsonb_typeof(rules) = 'array'),
  fallback UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  revision UUID NOT NULL DEFAULT gen_random_uuid(),
  enabled BOOLEAN NOT NULL DEFAULT FALSE CHECK (NOT enabled OR client_secret IS NOT NULL)
);

ALTER TABLE accounts
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD COLUMN provider_id UUID REFERENCES oidc_providers(id) ON DELETE RESTRICT,
  ADD COLUMN subject TEXT,
  ADD UNIQUE (provider_id, subject),
  ADD CONSTRAINT credential_source CHECK (
    (provider_id IS NULL AND subject IS NULL AND password_hash IS NOT NULL)
    OR (provider_id IS NOT NULL AND subject IS NOT NULL AND password_hash IS NULL AND NOT must_change_password)
  );

CREATE TABLE registrations (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  provider_id UUID REFERENCES oidc_providers(id) ON DELETE RESTRICT,
  subject TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (provider_id, subject),
  CHECK (
    (provider_id IS NULL AND subject IS NULL AND password_hash IS NOT NULL AND password_hash LIKE '$argon2id$%')
    OR (provider_id IS NOT NULL AND subject IS NOT NULL AND password_hash IS NULL)
  )
);

CREATE TABLE oidc_flows (
  state_hash BYTEA PRIMARY KEY,
  browser_hash BYTEA NOT NULL,
  provider_id UUID NOT NULL REFERENCES oidc_providers(id) ON DELETE CASCADE,
  revision UUID NOT NULL,
  nonce TEXT NOT NULL,
  verifier TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp() + interval '5 minutes'
);
CREATE INDEX oidc_flows_expiry ON oidc_flows (expires_at);
