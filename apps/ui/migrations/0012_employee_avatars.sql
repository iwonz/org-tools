-- Identity email swaps may delete and reinsert an ID within one transaction.
CREATE TABLE employee_avatars (
  employee_id UUID PRIMARY KEY REFERENCES employee_identities(employee_id)
    DEFERRABLE INITIALLY DEFERRED,
  data_url TEXT NOT NULL CHECK (
    octet_length(data_url) <= 2796227
    AND data_url ~* '^data:image/(png|jpeg|webp);base64,'
  )
);

INSERT INTO employee_avatars (employee_id, data_url)
SELECT (e->>'id')::uuid, e->>'avatarBase64Url'
FROM organization_documents, jsonb_array_elements(organization_json->'employees') AS e
WHERE e->>'avatarBase64Url' IS NOT NULL;

UPDATE organization_documents
SET organization_json = jsonb_set(organization_json, '{employees}', (
  SELECT jsonb_agg(jsonb_set(e, '{avatarBase64Url}', 'null'::jsonb) ORDER BY position)
  FROM jsonb_array_elements(organization_json->'employees') WITH ORDINALITY AS rows(e, position)
))
WHERE EXISTS (SELECT 1 FROM employee_avatars);
