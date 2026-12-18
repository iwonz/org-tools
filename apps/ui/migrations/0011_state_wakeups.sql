-- Wake application processes only after commit. Durable markers remain in server_events.
CREATE FUNCTION notify_state_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('org_tools_state', '');
  RETURN NULL;
END
$$;

CREATE TRIGGER state_events_committed AFTER INSERT ON server_events
  FOR EACH STATEMENT EXECUTE FUNCTION notify_state_change();

CREATE TRIGGER session_revoked AFTER UPDATE OF revoked_at OR DELETE ON sessions
  FOR EACH STATEMENT EXECUTE FUNCTION notify_state_change();
