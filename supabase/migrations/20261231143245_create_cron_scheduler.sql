/*
# Cron config table and reminder scheduler job

1. Plain-English summary
   This migration sets up the server-side scheduler that fires reminders even
   when the browser is closed. It creates a small private table holding a
   random secret key, and a cron job that runs every minute. Each run sends an
   authenticated HTTP request to the `send-reminders` edge function, which
   computes due reminders and delivers web-push notifications.

2. New Tables
   - `app.config`
     - `id` (integer primary key, always 1 — single row)
     - `cron_key` (text, not null) — random secret the edge function requires
     - `created_at` (timestamptz)

3. Modified Tables
   - None.

4. Security
   - `app.config` is in a separate schema, RLS enabled, no policies, no
     grants to anon/authenticated — only the service role (edge function)
     can read it.
   - The cron job reads the key from the table at run time, so the secret is
     never stored in code or in the cron command text.

5. Notes
   - Uses the `pg_cron` and `pg_net` extensions (enabled separately).
   - The job posts to the project's own `send-reminders` function every
     minute with a 25-second timeout.
*/
CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  cron_key text NOT NULL DEFAULT gen_random_uuid()::text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app.config ENABLE ROW LEVEL SECURITY;

INSERT INTO app.config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

SELECT cron.unschedule('workalert-send-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'workalert-send-reminders');

SELECT cron.schedule(
  'workalert-send-reminders',
  '*/1 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://mwxxnnhqhccqpfvcyrra.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-key', (SELECT cron_key FROM app.config WHERE id = 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  );
  $$
);