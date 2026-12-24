ALTER TABLE hr_people ADD COLUMN checkpoint jsonb;
UPDATE hr_sources SET plan=plan || '{"actions":{"hire":"auto","transfer":"auto","termination":"review","return":"review"}}'::jsonb WHERE plan IS NOT NULL;
