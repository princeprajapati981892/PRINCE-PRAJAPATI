/*
# Add exact due timestamp and web-push keys

1. Plain-English summary
   Two additions to make reminders accurate and deliverable:
   a) Tasks get an exact "due_at" moment (date + time + timezone combined),
      so reminders fire at the right local time no matter where the server
      runs. The website fills this in whenever a task is created or edited.
   b) The private app configuration table gets the web-push (VAPID) keys
      that let the server deliver push notifications to the browser.

2. Modified Tables
   - `tasks`
     - `due_at` (timestamptz, nullable) — exact due moment; the reminder
       scheduler prefers this over the separate date and time columns.
   - `app.config`
     - `vapid_public_key` (text) — public VAPID key shared with the browser.
     - `vapid_private_key` (jsonb) — private VAPID key, readable only by the
       server (the table is locked down with no public policies).

3. Security
   - No new access: `app.config` remains service-role-only.

4. Notes
   - Existing rows keep working: the scheduler falls back to the date and
     time columns when `due_at` is missing.
*/
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_at timestamptz;

ALTER TABLE app.config
  ADD COLUMN IF NOT EXISTS vapid_public_key text,
  ADD COLUMN IF NOT EXISTS vapid_private_key jsonb;

UPDATE app.config SET
  vapid_public_key = 'KtGgBcgvaUsWmgOy1bqSxCjg5T1vxYsj90dhm3wr7Ic.Fa1TqLiI3R8_hSVOJqLB-JHepH6VOK-VxYgDeBRx5cc',
  vapid_private_key = '{"kty":"EC","crv":"P-256","x":"KtGgBcgvaUsWmgOy1bqSxCjg5T1vxYsj90dhm3wr7Ic","y":"Fa1TqLiI3R8_hSVOJqLB-JHepH6VOK-VxYgDeBRx5cc","d":"vqcgCzAje55Cg9gzQpgNEoZu3OqfFaTqy5jpV3nrETI"}'::jsonb
WHERE id = 1
  AND vapid_public_key IS NULL;