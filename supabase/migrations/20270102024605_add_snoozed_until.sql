/*
# Add snooze support to tasks

1. Plain-English summary
   Adds a "snoozed_until" moment to tasks. When you press Snooze on a
   reminder, the website sets this to now + 15 minutes and the reminder
   scheduler (server-side and in-app) stays quiet until then. Reminders
   resume automatically afterwards.

2. Modified Tables
   - `tasks`
     - `snoozed_until` (timestamptz, nullable) — while this is in the future,
       reminders for the task are paused.

3. Security
   - No policy changes; the column is covered by the existing owner-scoped
     grants on `tasks`.
*/
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS snoozed_until timestamptz;