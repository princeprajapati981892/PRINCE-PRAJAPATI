import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ListTodo,
  AlarmClock,
  AlertTriangle,
  CheckCircle2,
  CalendarDays,
  Settings,
  BellRing,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { useSettings, useUpdateSettings } from "@/hooks/use-tasks";
import { Button } from "@/components/ui/controls";

export type PageId =
  | "dashboard"
  | "tasks"
  | "pending"
  | "overdue"
  | "completed"
  | "reports"
  | "settings";

export const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "tasks", label: "My Tasks", icon: ListTodo },
  { id: "pending", label: "Pending Tasks", icon: AlarmClock },
  { id: "overdue", label: "Overdue Tasks", icon: AlertTriangle },
  { id: "completed", label: "Completed Tasks", icon: CheckCircle2 },
  { id: "reports", label: "Daily Reports", icon: CalendarDays },
  { id: "settings", label: "Settings", icon: Settings },
];

function useTheme() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const theme = settings?.theme ?? "system";

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark =
        theme === "dark" ||
        (theme === "system" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", dark);
    };
    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme]);

  return {
    theme,
    setTheme: (t: "light" | "dark" | "system") => updateSettings.mutate({ theme: t }),
    toggleDark: () => {
      const dark = document.documentElement.classList.contains("dark");
      updateSettings.mutate({ theme: dark ? "light" : "dark" });
    },
  };
}

export default function AppShell({
  page,
  onNavigate,
  children,
}: {
  page: PageId;
  onNavigate: (page: PageId) => void;
  children: React.ReactNode;
}) {
  const { toggleDark } = useTheme();
  const [darkNow, setDarkNow] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const observer = new MutationObserver(() =>
      setDarkNow(document.documentElement.classList.contains("dark")),
    );
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    setDarkNow(document.documentElement.classList.contains("dark"));
    return () => observer.disconnect();
  }, []);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => {
            onNavigate(id);
            setMenuOpen(false);
          }}
          className={cn(
            "flex items-center gap-3 h-10 px-3 rounded-lg text-sm transition-colors cursor-pointer w-full text-left",
            page === id
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-40 w-60 flex-col bg-sidebar p-4 border-r border-border">
        <div className="flex items-center gap-2 px-2 py-3 mb-4">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
            <BellRing className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-bold tracking-tight">WorkAlert</span>
        </div>
        {nav}
        <div className="mt-auto pt-4 flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Toggle dark mode" onClick={toggleDark}>
            {darkNow ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => void supabase.auth.signOut()}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </aside>

      {/* Top bar (mobile) */}
      <header className="md:hidden sticky top-0 z-40 bg-background/90 backdrop-blur border-b border-border">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
              <BellRing className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold tracking-tight">WorkAlert</span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Toggle dark mode" onClick={toggleDark}>
              {darkNow ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        {menuOpen && (
          <div className="border-t border-border p-3 pb-4">{nav}</div>
        )}
      </header>

      <main className="md:pl-60">
        <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
      </main>
    </div>
  );
}
