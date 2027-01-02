# Project memory

## Product intent & audience

- **WorkAlert** – "Your Personal Work Assistant": responsive web app (explicitly not a native mobile app) for personal work/task management.
- Single-user initially (the owner), but architecture should stay multi-user-ready for a future public release.
- Core value: full task lifecycle management plus a **real, working reminder system** (pre-deadline + repeated post-deadline reminders, snooze, mark-complete, dedupe, auto-stop on completion).

## Brand personality & voice

- Professional, clean, efficient; productivity-tool tone.
- UI copy should be direct and action-oriented (e.g., "Mark as Completed", "Snooze").

## Visual design & UX direction

- Sidebar navigation: Dashboard, My Tasks, Pending Tasks, Overdue Tasks, Completed Tasks, Daily Reports, Settings.
- Dashboard shows live stats: total, pending, in-progress, completed, overdue tasks, today's work, upcoming deadlines, recently completed — all auto-updating.
- Light and dark mode; sound notifications toggle.
- Responsive across desktop, laptop, tablet, mobile; fast and easy to use.
- Sections: My Tasks (add/edit/delete/search/filter), Pending/Overdue/Completed lists, Daily Reports with history and inline status updates.
- No dummy data or fake functionality in the final product.

## Decisions, constraints & rationale

- **Supabase** backend: personal login/auth, permanent task storage, reminder settings/history, secure per-user data, automatic updates.
- Web-only stack: browser notifications, service workers, Web Push, server-side scheduling (cron) — reminders should work even when the site is closed, within browser/device limits.
- Task model: name, description, category, start date, due date+time, priority (High/Medium/Low), status (Pending/In Progress/Completed), reminder frequency, notes.
- Reminder intervals: 15 min, 30 min, 1 hr, 2 hr, custom. Completed tasks stop all future reminders. Overdue = deadline passed and not completed.
- Settings: notification prefs, default reminder frequency, theme, sound, personal account settings, CSV export.
- A schema addition stores an exact due timestamp (so reminders fire at correct local time) and space for web-push keys.
- A workspace reset previously wiped local files; the Supabase database survived (4 tables, cron job active). Local source was rebuilt from archives; keep env vars for Supabase/web-push configured outside source.

## Open questions & assumptions

- Exact web-push delivery when the browser/site is fully closed varies by platform — treat as best-effort per device support.
- Custom reminder interval boundaries and timezone handling (user's local time) need verification in testing.
- Multi-user migration path (RLS, roles) assumed prepared but not yet exercised.
- Verify end-to-end: task CRUD, status updates, overdue detection, repeated reminders, dedupe, auto-cancellation on completion.