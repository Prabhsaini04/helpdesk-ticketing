-- Defense-in-depth for REQ-020/021 "immutable" audit/custody/notification
-- logs (ENG-HLP-005 recommendation): Postgres has no WORM guarantee by
-- default, and the application layer alone (no update/delete method
-- exposed in lib/audit, lib/services) is a convention, not a hard
-- guarantee. These triggers raise an exception on any UPDATE or DELETE
-- against the three append-only tables, so even a bug or a manual `psql`
-- session cannot silently mutate the audit trail.

CREATE OR REPLACE FUNCTION reject_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only: % is not permitted', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update
  BEFORE UPDATE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER audit_log_no_delete
  BEFORE DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER notification_log_no_update
  BEFORE UPDATE ON "NotificationLog"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER notification_log_no_delete
  BEFORE DELETE ON "NotificationLog"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER asset_custody_log_no_delete
  BEFORE DELETE ON "AssetCustodyLog"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
