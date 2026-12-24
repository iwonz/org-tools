ALTER TABLE hr_sources ADD COLUMN managed_units jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(managed_units)='array');
UPDATE hr_sources SET plan=plan || '{"syncTeams":false}'::jsonb WHERE plan IS NOT NULL;
