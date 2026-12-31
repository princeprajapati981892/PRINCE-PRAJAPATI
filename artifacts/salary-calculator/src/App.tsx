import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import SalaryCalculator from "@/pages/SalaryCalculator";
import SplashScreen from "@/components/SplashScreen";

const queryClient = new QueryClient();

function App() {
  const [splashDone, setSplashDone] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
      <div
        style={{
          transition: "opacity 0.5s ease",
          opacity: splashDone ? 1 : 0,
          pointerEvents: splashDone ? "all" : "none",
        }}
      >
        <SalaryCalculator />
      </div>
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
