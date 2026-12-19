CREATE TABLE administrator_recovery_codes (
  account_id UUID NOT NULL REFERENCES administrator_factors(account_id) ON DELETE CASCADE,
  digest BYTEA NOT NULL CHECK (octet_length(digest) = 32),
  PRIMARY KEY (account_id, digest)
);
