import { useEffect, useState } from "react";

interface Props {
  onDone: () => void;
}

export default function SplashScreen({ onDone }: Props) {
  const [phase, setPhase] = useState<"enter" | "hold" | "exit">("enter");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("hold"), 100);
    const t2 = setTimeout(() => setPhase("exit"), 9200);
    const t3 = setTimeout(() => onDone(), 10000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onDone]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "linear-gradient(135deg, #0ea5e9 0%, #1d6fa8 50%, #0c4a6e 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Poppins', sans-serif",
        transition: "opacity 0.7s ease, transform 0.7s ease",
        opacity: phase === "exit" ? 0 : 1,
        transform: phase === "exit" ? "scale(1.04)" : "scale(1)",
        pointerEvents: phase === "exit" ? "none" : "all",
      }}
    >
      {/* Animated background rings */}
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.08)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: `${340 + i * 160}px`,
              height: `${340 + i * 160}px`,
              animation: `splash-ring ${2.5 + i * 0.5}s ease-in-out infinite`,
              animationDelay: `${i * 0.4}s`,
            }}
          />
        ))}
      </div>

      {/* Logo circle */}
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: "28px",
          background: "rgba(255,255,255,0.15)",
          backdropFilter: "blur(10px)",
          border: "1.5px solid rgba(255,255,255,0.3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 24,
          boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
          transition: "opacity 0.6s ease, transform 0.6s cubic-bezier(0.34,1.56,0.64,1)",
          opacity: phase === "enter" ? 0 : 1,
          transform: phase === "enter" ? "translateY(20px) scale(0.8)" : "translateY(0) scale(1)",
        }}
      >
        {/* Rupee coin icon */}
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 8h5a2 2 0 0 1 0 4H8" />
          <path d="M8 12l5 4" />
          <line x1="8" y1="10" x2="14" y2="10" />
        </svg>
      </div>

      {/* App name */}
      <div
        style={{
          transition: "opacity 0.7s ease 0.15s, transform 0.7s cubic-bezier(0.34,1.56,0.64,1) 0.15s",
          opacity: phase === "enter" ? 0 : 1,
          transform: phase === "enter" ? "translateY(16px)" : "translateY(0)",
          textAlign: "center",
        }}
      >
        <h1
          style={{
            fontSize: "42px",
            fontWeight: 800,
            color: "#ffffff",
            letterSpacing: "-1px",
            lineHeight: 1,
            margin: 0,
            textShadow: "0 2px 20px rgba(0,0,0,0.2)",
          }}
        >
          Month<span style={{ color: "#bae6fd" }}>Earn</span>
        </h1>
        <p
          style={{
            marginTop: 8,
            fontSize: "13px",
            fontWeight: 500,
            color: "rgba(255,255,255,0.65)",
            letterSpacing: "3px",
            textTransform: "uppercase",
          }}
        >
          Salary Calculator
        </p>
      </div>

      {/* Tagline */}
      <div
        style={{
          marginTop: 32,
          transition: "opacity 0.7s ease 0.35s, transform 0.7s ease 0.35s",
          opacity: phase === "enter" ? 0 : 1,
          transform: phase === "enter" ? "translateY(12px)" : "translateY(0)",
        }}
      >
        <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "12px", fontWeight: 500, textAlign: "center" }}>
          Calculate • Save • Download
        </p>
      </div>

      {/* Developer credit */}
      <div
        style={{
          marginTop: 20,
          transition: "opacity 0.7s ease 0.5s, transform 0.7s ease 0.5s",
          opacity: phase === "enter" ? 0 : 1,
          transform: phase === "enter" ? "translateY(10px)" : "translateY(0)",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <div style={{ width: 28, height: 1, background: "rgba(255,255,255,0.25)", borderRadius: 2 }} />
        <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "11px", fontWeight: 600, letterSpacing: "1.5px", textTransform: "uppercase", margin: 0 }}>
          by Prince Prajapati
        </p>
        <div style={{ width: 28, height: 1, background: "rgba(255,255,255,0.25)", borderRadius: 2 }} />
      </div>

      {/* Loading bar */}
      <div
        style={{
          position: "absolute",
          bottom: 48,
          left: "50%",
          transform: "translateX(-50%)",
          width: 120,
          height: 3,
          borderRadius: 8,
          background: "rgba(255,255,255,0.15)",
          overflow: "hidden",
          transition: "opacity 0.5s ease 0.4s",
          opacity: phase === "enter" ? 0 : 1,
        }}
      >
        <div
          style={{
            height: "100%",
            borderRadius: 8,
            background: "rgba(255,255,255,0.85)",
            transition: phase === "hold" ? "width 8.8s cubic-bezier(0.4,0,0.2,1)" : "none",
            width: phase === "hold" || phase === "exit" ? "100%" : "0%",
          }}
        />
      </div>

      <style>{`
        @keyframes splash-ring {
          0%, 100% { opacity: 0.4; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 0.1; transform: translate(-50%, -50%) scale(1.05); }
        }
      `}</style>
    </div>
  );
}
