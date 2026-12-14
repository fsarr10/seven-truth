CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pgcrypto;
--> statement-breakpoint
ALTER TABLE "reservations"
  ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist ("room_id" WITH =, "period" WITH &&)
  WHERE ("status" IN ('pending', 'confirmed', 'done'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transactions_occurred_at_idx" ON "transactions" ("occurred_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reservations_starts_at_idx" ON "reservations" ("starts_at", "ends_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_at_idx" ON "audit_log" ("at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tasks_assignee_status_idx" ON "tasks" ("assignee_id", "status");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % en lecture seule : modification interdite', TG_TABLE_NAME
    USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER transactions_immutable
  BEFORE UPDATE OR DELETE ON "transactions"
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE TRIGGER audit_immutable
  BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION forbid_closed_month_transaction() RETURNS trigger AS $$
DECLARE
  target_month date;
BEGIN
  target_month := date_trunc('month', NEW.occurred_at AT TIME ZONE 'Africa/Dakar')::date;
  IF EXISTS (SELECT 1 FROM "closed_months" WHERE "month" = target_month) THEN
    RAISE EXCEPTION 'Le mois % est clôturé : aucune nouvelle écriture financière autorisée.', to_char(target_month, 'YYYY-MM')
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER transactions_closed_month_guard
  BEFORE INSERT ON "transactions"
  FOR EACH ROW EXECUTE FUNCTION forbid_closed_month_transaction();
--> statement-breakpoint
CREATE OR REPLACE VIEW "v_daily_finance_summary" AS
SELECT
  (date_trunc('day', t.occurred_at AT TIME ZONE 'Africa/Dakar'))::date AS day_dakar,
  t.direction,
  t.method,
  t.category,
  COUNT(*)::int AS tx_count,
  COALESCE(SUM(t.amount_fcfa), 0)::bigint AS total_fcfa
FROM "transactions" t
GROUP BY 1, 2, 3, 4;
--> statement-breakpoint
CREATE OR REPLACE VIEW "v_room_daily_sessions" AS
SELECT
  r.room_id,
  rm.name AS room_name,
  (date_trunc('day', r.starts_at AT TIME ZONE 'Africa/Dakar'))::date AS day_dakar,
  r.status,
  COUNT(*)::int AS session_count,
  COALESCE(SUM(EXTRACT(EPOCH FROM (r.ends_at - r.starts_at)) / 3600.0), 0)::numeric(10, 2) AS booked_hours
FROM "reservations" r
JOIN "rooms" rm ON rm.id = r.room_id
WHERE r.status IN ('confirmed', 'done')
GROUP BY 1, 2, 3, 4;
