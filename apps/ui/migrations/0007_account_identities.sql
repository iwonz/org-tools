ALTER TABLE oidc_providers ADD COLUMN preset TEXT NOT NULL DEFAULT 'custom'
  CHECK (preset IN ('custom','authentik','authelia','logto','keycloak','auth0'));

CREATE TABLE account_identities (
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES oidc_providers(id) ON DELETE RESTRICT,
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
  PRIMARY KEY (account_id, provider_id),
  UNIQUE (provider_id, subject)
);

INSERT INTO account_identities(account_id,provider_id,subject)
SELECT id,provider_id,subject FROM accounts WHERE provider_id IS NOT NULL;

ALTER TABLE accounts DROP CONSTRAINT credential_source, DROP COLUMN subject;
ALTER TABLE accounts RENAME COLUMN provider_id TO sole_provider_id;
ALTER TABLE accounts
  ADD CONSTRAINT credential_source CHECK (
    (password_hash IS NOT NULL AND sole_provider_id IS NULL)
    OR (password_hash IS NULL AND sole_provider_id IS NOT NULL AND NOT must_change_password)
  ),
  ADD CONSTRAINT sole_provider_identity FOREIGN KEY (id,sole_provider_id)
    REFERENCES account_identities(account_id,provider_id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE oidc_flows ADD COLUMN link_session_id UUID REFERENCES sessions(id) ON DELETE CASCADE;
CREATE INDEX oidc_flows_session ON oidc_flows(link_session_id) WHERE link_session_id IS NOT NULL;

-- Activation now assigns Employee, including for pending requests. Existing roles are untouched.
ALTER TABLE registrations DROP COLUMN role_id;
ALTER TABLE oidc_providers DROP COLUMN groups_claim, DROP COLUMN rules, DROP COLUMN fallback;
