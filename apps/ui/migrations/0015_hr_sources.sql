CREATE TABLE hr_sources (
  id uuid PRIMARY KEY,
  revision uuid NOT NULL,
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
  credential text,
  enabled boolean NOT NULL DEFAULT false,
  next_run timestamptz,
  history jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_array_length(history) <= 50),
  modified timestamptz NOT NULL DEFAULT clock_timestamp()
);
