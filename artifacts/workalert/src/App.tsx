import { useAuth } from "@/hooks/use-auth";
import AuthPage from "@/pages/AuthPage";
import Dashboard from "@/pages/Dashboard";
import AppShell from "@/components/AppShell";
import { Loader2 } from "lucide-react";

export default function App() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) return <AuthPage />;

  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}
