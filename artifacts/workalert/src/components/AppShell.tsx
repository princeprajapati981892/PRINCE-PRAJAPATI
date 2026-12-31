import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ListTodo,
  History,
  Settings,
  BellRing,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { useSettings, useUpdateSettings } from "@/hooks/use-tasks";
import { Button } from "@/components/ui/button";

type Page = "dashboard" | "tasks" | "history" | "settings";

const NAV: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

function useTheme() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const theme = settings?.theme ?? "system";

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      if (theme === "system") {
        const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.classList.toggle("dark", dark);
      } else {
        root.classList.toggle("dark", theme === "dark");
      }
    };
    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme]);

  const setTheme = (next: "light" | "dark" | "system") => {
    updateSettings.mutate({ theme: next });
  };

  const isDark = () => document.documentElement.classList.contains("dark");
  return { theme, setTheme, isDark };
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<Page>(() => {
    const hash = window.location.hash.replace("#", "");
    return NAV.some((n) => n.id === hash) ? (hash as Page) : "dashboard";
  });
  const { theme, setTheme, isDark } = useTheme();
  const [darkNow, setDarkNow] = useState(false);

  useEffect(() => {
    window.location.hash = page;
  }, [page]);

  // Track the resolved theme so the toggle can flip light/dark directly.
  useEffect(() => {
    const observer = new MutationObserver(() => setDarkNow(isDark()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    setDarkNow(isDark());
    return () => observer.disconnect();
  }, [isDark]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-background/90 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
              <BellRing className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold tracking-tight truncate">WorkAlert</span>
          </div>
          <nav className="hidden md:flex items-center gap-1">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setPage(id)}
                className={cn(
                  "flex items-center gap-1.5 h-8 px-3 rounded-md text-sm transition-colors cursor-pointer",
                  page === id
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle dark mode"
              onClick={() => setTheme(darkNow ? "light" : "dark")}
            >
              {darkNow ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={() => void supabase.auth.signOut()}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-10">{children}</main>

      {/* Bottom nav (mobile) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border">
        <div className="grid grid-cols-4">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setPage(id)}
              className={cn(
                "flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition-colors",
                page === id
                  ? "text-primary font-medium"
                  : "text-muted-foreground",
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
