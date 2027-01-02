import { useState, useEffect } from "react";
import AppShell, { type PageId } from "@/components/AppShell";
import Dashboard from "@/pages/Dashboard";
import MyTasks from "@/pages/MyTasks";
import { PendingTasks, OverdueTasks, CompletedTasks } from "@/pages/TaskPages";
import DailyReports from "@/pages/DailyReports";
import SettingsPage from "@/pages/Settings";
import AuthPage from "@/pages/AuthPage";
import { useAuth } from "@/hooks/use-auth";
import { useReminderEngine } from "@/hooks/use-reminder-engine";
import { registerServiceWorker } from "@/lib/reminders";

const VALID_PAGES: PageId[] = [
  "dashboard",
  "tasks",
  "pending",
  "overdue",
  "completed",
  "reports",
  "settings",
];

function AppContent() {
  const [page, setPage] = useState<PageId>(() => {
    const hash = window.location.hash.replace("#", "");
    return VALID_PAGES.includes(hash as PageId) ? (hash as PageId) : "dashboard";
  });

  useReminderEngine();

  useEffect(() => {
    window.location.hash = page;
  }, [page]);

  useEffect(() => {
    void registerServiceWorker();
  }, []);

  return (
    <AppShell page={page} onNavigate={setPage}>
      {page === "dashboard" && <Dashboard onNavigate={(p) => setPage(p as PageId)} />}
      {page === "tasks" && <MyTasks />}
      {page === "pending" && <PendingTasks />}
      {page === "overdue" && <OverdueTasks />}
      {page === "completed" && <CompletedTasks />}
      {page === "reports" && <DailyReports />}
      {page === "settings" && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!session) return <AuthPage />;
  return <AppContent />;
}
