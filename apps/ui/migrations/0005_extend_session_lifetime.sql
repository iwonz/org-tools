UPDATE sessions
SET idle_expires_at = created_at + interval '31 days',
    absolute_expires_at = created_at + interval '31 days'
WHERE revoked_at IS NULL
  AND idle_expires_at > clock_timestamp()
  AND absolute_expires_at > clock_timestamp();
