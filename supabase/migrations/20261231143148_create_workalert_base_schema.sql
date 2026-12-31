/*
# WorkAlert base schema: tasks, user settings, notification log, push subscriptions

1. Plain-English summary
   WorkAlert is a personal work-reminder app. This migration creates the four
   tables the app needs: the tasks themselves, each user's reminder settings,
   a log of every reminder sent, and the web-push subscriptions used to deliver
   reminders. Every user can only ever see and touch their own rows.

2. New Tables
   - `tasks`
     - `id` (uuid, primary key)
     - `user_id` (uuid, not null, defaults to the signed-in user, references auth.users)
     - `title` (text, not null) — required task title
     - `description` (text) — optional longer description
     - `category` (text) — free-form category label
     - `start_date` (date) — when work on the task begins
     - `due_date` (date, not null) — calendar day the task is due
     - `due_time` (time, not null) — time of day the task is due
     - `priority` (text, not null, default 'medium') — 'high' | 'medium' | 'low'
     - `status` (text, not null, default 'pending') — 'pending' | 'in_progress' | 'completed'
     - `reminder_enabled` (boolean, default true) — master switch for this task's reminders
     - `reminder_time` (integer) — minutes before due to fire the first reminder
     - `reminder_interval` (integer) — minutes between repeated reminders
     - `repeat` (jsonb) — repetition rule, e.g. {"type":"none"} or {"type":"daily"}
     - `notes` (text) — free-form notes
     - `completed_at` (timestamptz) — when the task was completed
     - `created_at`, `updated_at` (timestamptz)
   - `user_settings`
     - `id` (uuid, primary key, one row per user, user_id is the unique key)
     - `user_id` (uuid, not null, defaults to signed-in user, unique)
     - `reminders_paused` (boolean, default false) — pause all reminders
     - `default_reminder_time` (integer, default 30) — minutes before due
     - `default_reminder_interval` (integer, default 60) — minutes between repeats
     - `theme` (text, default 'system') — 'light' | 'dark' | 'system'
     - `sound_enabled` (boolean, default true)
     - `notifications_enabled` (boolean, default true)
   - `notification_log`
     - `id` (uuid, primary key)
     - `user_id` (uuid, not null, defaults to signed-in user)
     - `task_id` (uuid, references tasks, deleted with the task)
     - `type` (text, not null) — 'reminder' | 'due' | 'overdue' | 'completed' | 'snoozed' | 'system'
     - `title` (text, not null)
     - `body` (text, not null)
     - `dedupe_key` (text, unique, not null) — prevents duplicate notifications
     - `created_at` (timestamptz)
   - `push_subscriptions`
     - `id` (uuid, primary key)
     - `user_id` (uuid, not null, defaults to signed-in user)
     - `endpoint` (text, unique, not null) — the browser's push endpoint URL
     - `p256h` (text, not null) — key material for encrypting pushes
     - `auth` (text, not null) — key material for encrypting pushes
     - `created_at` (timestamptz)

3. Modified Tables
   - None. All tables are new.

4. Security
   - RLS enabled on all four tables.
   - CRUD granted to `authenticated` only; every policy checks `auth.uid() = user_id`.
   - `user_id` columns default to `auth.uid()` so client inserts may omit them.
   - No `anon` policies: unauthenticated visitors can read or write nothing.

5. Notes
   - Indexes on `tasks(user_id, status)`, `tasks(user_id, due_date)` and
     `push_subscriptions(user_id)` for the queries the app runs.
   - The unique index on `notification_log.dedupe_key` is what allows the
     reminder scheduler to use "insert, ignore conflict" to never double-send.
*/
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  category text,
  start_date date,
  due_date date NOT NULL,
  due_time time NOT NULL DEFAULT '09:00',
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'pending',
  reminder_enabled boolean NOT NULL DEFAULT true,
  reminder_time integer,
  reminder_interval integer,
  repeat jsonb NOT NULL DEFAULT '{"type":"none"}'::jsonb,
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  reminders_paused boolean NOT NULL DEFAULT false,
  default_reminder_time integer NOT NULL DEFAULT 30,
  default_reminder_interval integer NOT NULL DEFAULT 60,
  theme text NOT NULL DEFAULT 'system',
  sound_enabled boolean NOT NULL DEFAULT true,
  notifications_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'reminder',
  title text NOT NULL,
  body text NOT NULL,
  dedupe_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256h text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tasks_user_status_idx ON tasks (user_id, status);
CREATE INDEX IF NOT EXISTS tasks_user_due_idx ON tasks (user_id, due_date);
CREATE INDEX IF NOT EXISTS notification_log_user_idx ON notification_log (user_id, created_at);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notification_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_settings TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON notification_log TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions TO service_role;

DROP POLICY IF EXISTS "select_own_tasks" ON tasks;
CREATE POLICY "select_own_tasks" ON tasks FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_tasks" ON tasks;
CREATE POLICY "insert_own_tasks" ON tasks FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_tasks" ON tasks;
CREATE POLICY "update_own_tasks" ON tasks FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_tasks" ON tasks;
CREATE POLICY "delete_own_tasks" ON tasks FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_settings" ON user_settings;
CREATE POLICY "select_own_settings" ON user_settings FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_settings" ON user_settings;
CREATE POLICY "insert_own_settings" ON user_settings FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_settings" ON user_settings;
CREATE POLICY "update_own_settings" ON user_settings FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_settings" ON user_settings;
CREATE POLICY "delete_own_settings" ON user_settings FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_notification_log" ON notification_log;
CREATE POLICY "select_own_notification_log" ON notification_log FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_notification_log" ON notification_log;
CREATE POLICY "insert_own_notification_log" ON notification_log FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_notification_log" ON notification_log;
CREATE POLICY "update_own_notification_log" ON notification_log FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_notification_log" ON notification_log;
CREATE POLICY "delete_own_notification_log" ON notification_log FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_push_subscriptions" ON push_subscriptions;
CREATE POLICY "select_own_push_subscriptions" ON push_subscriptions FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_push_subscriptions" ON push_subscriptions;
CREATE POLICY "insert_own_push_subscriptions" ON push_subscriptions FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_push_subscriptions" ON push_subscriptions;
CREATE POLICY "update_own_push_subscriptions" ON push_subscriptions FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_push_subscriptions" ON push_subscriptions;
CREATE POLICY "delete_own_push_subscriptions" ON push_subscriptions FOR DELETE
TO authenticated USING (auth.uid() = user_id);