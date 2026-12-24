ALTER TABLE hr_sources ADD COLUMN plan jsonb;
CREATE TABLE hr_people (
 source_id uuid NOT NULL REFERENCES hr_sources(id) ON DELETE CASCADE,
 person_id uuid NOT NULL,
 employee_id uuid NOT NULL UNIQUE,
 PRIMARY KEY(source_id,person_id)
);
CREATE INDEX hr_sources_due ON hr_sources(next_run) WHERE enabled;
