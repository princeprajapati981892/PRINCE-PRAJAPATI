import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import t, { LANGUAGES, type LangCode } from "../i18n";

const STORAGE_KEY = "salary_calculator_data";
const THEME_KEY = "monthEarn_theme";
const LANG_KEY = "monthEarn_lang";

interface SalaryRecord {
  id: string;
  companyName: string;
  salaryMonth: string;
  name: string;
  employeeId: string;
  basicSalary: string;
  overtimeHours: string;
  fineHours: string;
  presentDays: string;
  totalDays: string;
  advance: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface CalculationResult {
  perDaySalary: number;
  perHourRate: number;
  earnedBasic: number;
  overtimePay: number;
  fineAmount: number;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
}

function calculateSalary(record: SalaryRecord): CalculationResult {
  const basic = parseFloat(record.basicSalary) || 0;
  const totalDays = getWorkingDays(record.salaryMonth);
  const presentDays = parseFloat(record.presentDays) || 0;
  const overtimeHours = parseFloat(record.overtimeHours) || 0;
  const fineHours = parseFloat(record.fineHours) || 0;
  const advance = parseFloat(record.advance) || 0;
  const perDaySalary = basic / totalDays;
  const perHourRate = perDaySalary / 8;
  const earnedBasic = perDaySalary * presentDays;
  const overtimePay = overtimeHours * perHourRate;
  const fineAmount = fineHours * perHourRate;
  const grossSalary = earnedBasic + overtimePay;
  const totalDeductions = fineAmount + advance;
  const netSalary = grossSalary - totalDeductions;
  return { perDaySalary, perHourRate, earnedBasic, overtimePay, fineAmount, grossSalary, totalDeductions, netSalary };
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getWorkingDays(yearMonth: string): number {
  if (!yearMonth) return 30;
  const [year, month] = yearMonth.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) + " • " + d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

const emptyRecord = (): SalaryRecord => ({
  id: generateId(),
  companyName: "",
  salaryMonth: currentMonth(),
  name: "",
  employeeId: "",
  basicSalary: "",
  overtimeHours: "",
  fineHours: "",
  presentDays: "",
  totalDays: "26",
  advance: "",
  notes: "",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

function SalarySlip({ record, result, lang }: { record: SalaryRecord; result: CalculationResult; lang: LangCode }) {
  const tr = t[lang];
  const date = new Date(record.createdAt);
  const monthYear = record.salaryMonth
    ? new Date(record.salaryMonth + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })
    : date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const isRtl = LANGUAGES.find((l) => l.code === lang)?.rtl;

  return (
    <div id="salary-slip-content" style={{ fontFamily: "Arial, sans-serif", fontSize: "13px", color: "#111", width: "700px", margin: "0 auto", background: "#fff", direction: isRtl ? "rtl" : "ltr" }}>
      <div style={{ background: "#1d6fa8", color: "#fff", padding: "24px 32px", textAlign: "center" }}>
        {record.companyName && <div style={{ fontSize: "22px", fontWeight: "bold", letterSpacing: "1px", marginBottom: "4px" }}>{record.companyName}</div>}
        <div style={{ fontSize: "15px", fontWeight: "600", letterSpacing: "2px", opacity: 0.85 }}>{tr.salarySlipTitle} — {monthYear.toUpperCase()}</div>
      </div>

      <div style={{ padding: "20px 32px", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", gap: "16px" }}>
        <div><div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "2px" }}>{tr.nameLabel.toUpperCase()}</div><div style={{ fontWeight: "700", fontSize: "15px" }}>{record.name || "—"}</div></div>
        <div><div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "2px" }}>{tr.employeeIdLabel.toUpperCase()}</div><div style={{ fontWeight: "700", fontSize: "15px" }}>{record.employeeId || "—"}</div></div>
        <div><div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "2px" }}>{tr.attendance.toUpperCase()}</div><div style={{ fontWeight: "700", fontSize: "15px" }}>{record.presentDays || 0} / {getWorkingDays(record.salaryMonth)} {tr.daysUnit}</div></div>
        <div style={{ textAlign: isRtl ? "left" : "right" }}><div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "2px" }}>{tr.date.toUpperCase()}</div><div style={{ fontWeight: "700", fontSize: "15px" }}>{date.toLocaleDateString("en-IN")}</div></div>
      </div>

      <div style={{ padding: "20px 32px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0" }}>
        <div style={{ paddingRight: "16px", borderRight: "1px solid #e5e7eb" }}>
          <div style={{ fontSize: "11px", fontWeight: "700", color: "#16a34a", letterSpacing: "1px", marginBottom: "12px", borderBottom: "2px solid #16a34a", paddingBottom: "4px" }}>{tr.earningsLabel}</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.basicSalaryLabel.split("(")[0].trim()}</td><td style={{ padding: "6px 0", textAlign: "right" }}>{formatINR(parseFloat(record.basicSalary) || 0)}</td></tr>
              <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.perDayRate}</td><td style={{ padding: "6px 0", textAlign: "right" }}>{formatINR(result.perDaySalary)}</td></tr>
              <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.earned} ({record.presentDays || 0} {tr.daysUnit})</td><td style={{ padding: "6px 0", textAlign: "right" }}>{formatINR(result.earnedBasic)}</td></tr>
              {result.overtimePay > 0 && <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.overtime} ({record.overtimeHours} {tr.hrsUnit})</td><td style={{ padding: "6px 0", textAlign: "right", color: "#16a34a", fontWeight: "600" }}>+{formatINR(result.overtimePay)}</td></tr>}
              <tr style={{ borderTop: "1px solid #d1fae5" }}><td style={{ padding: "8px 0", fontWeight: "700", color: "#16a34a" }}>{tr.grossSalary}</td><td style={{ padding: "8px 0", textAlign: "right", fontWeight: "700", color: "#16a34a" }}>{formatINR(result.grossSalary)}</td></tr>
            </tbody>
          </table>
        </div>
        <div style={{ paddingLeft: "16px" }}>
          <div style={{ fontSize: "11px", fontWeight: "700", color: "#dc2626", letterSpacing: "1px", marginBottom: "12px", borderBottom: "2px solid #dc2626", paddingBottom: "4px" }}>{tr.deductionsLabel}</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {result.fineAmount > 0 && <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.fine} ({record.fineHours} {tr.hrsUnit})</td><td style={{ padding: "6px 0", textAlign: "right", color: "#dc2626" }}>-{formatINR(result.fineAmount)}</td></tr>}
              {parseFloat(record.advance) > 0 && <tr><td style={{ padding: "6px 0", color: "#374151" }}>{tr.advance}</td><td style={{ padding: "6px 0", textAlign: "right", color: "#dc2626" }}>-{formatINR(parseFloat(record.advance))}</td></tr>}
              {result.totalDeductions === 0 && <tr><td style={{ padding: "6px 0", color: "#9ca3af" }} colSpan={2}>{tr.noDeductions}</td></tr>}
              <tr style={{ borderTop: "1px solid #fee2e2" }}><td style={{ padding: "8px 0", fontWeight: "700", color: "#dc2626" }}>{tr.totalDeductions}</td><td style={{ padding: "8px 0", textAlign: "right", fontWeight: "700", color: "#dc2626" }}>-{formatINR(result.totalDeductions)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ margin: "0 32px 24px", background: "#1d6fa8", color: "#fff", borderRadius: "8px", padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: "14px", fontWeight: "600", opacity: 0.85 }}>{tr.netSalaryPayable}</div>
        <div style={{ fontSize: "24px", fontWeight: "800" }}>{formatINR(result.netSalary)}</div>
      </div>

      {record.notes && (
        <div style={{ margin: "0 32px 16px", padding: "12px 16px", background: "#f9fafb", borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "12px", color: "#374151" }}>
          <strong>{tr.notes}:</strong> {record.notes}
        </div>
      )}

      <div style={{ margin: "0 32px 32px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px" }}>
        <div style={{ borderTop: "1px solid #9ca3af", paddingTop: "8px", textAlign: "center", fontSize: "11px", color: "#6b7280" }}>{tr.employeeSignature}</div>
        <div style={{ borderTop: "1px solid #9ca3af", paddingTop: "8px", textAlign: "center", fontSize: "11px", color: "#6b7280" }}>{tr.employerSignature}</div>
      </div>

      <div style={{ background: "#f9fafb", padding: "10px 32px", textAlign: "center", fontSize: "10px", color: "#9ca3af", borderTop: "1px solid #e5e7eb" }}>
        {tr.generatedBy}{record.companyName ? ` — ${record.companyName}` : ""}
      </div>
    </div>
  );
}

export default function SalaryCalculator() {
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [current, setCurrent] = useState<SalaryRecord>(emptyRecord);
  const [darkMode, setDarkMode] = useState(false);
  const [lang, setLang] = useState<LangCode>("en");
  const [langOpen, setLangOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [autoSavedMsg, setAutoSavedMsg] = useState(false);
  const [manualSaved, setManualSaved] = useState(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slipRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  const tr = t[lang];
  const isRtl = LANGUAGES.find((l) => l.code === lang)?.rtl ?? false;

  useEffect(() => {
    const theme = localStorage.getItem(THEME_KEY);
    if (theme === "dark") { setDarkMode(true); document.documentElement.classList.add("dark"); }
    const savedLang = localStorage.getItem(LANG_KEY) as LangCode | null;
    if (savedLang && t[savedLang]) setLang(savedLang);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRecords(JSON.parse(raw) as SalaryRecord[]);
    } catch { }
  }, []);

  useEffect(() => {
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
  }, [isRtl]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  const changeLang = (code: LangCode) => {
    setLang(code);
    localStorage.setItem(LANG_KEY, code);
    setLangOpen(false);
  };

  const saveAllToStorage = useCallback((data: SalaryRecord[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, []);

  const triggerAutoSave = useCallback((record: SalaryRecord, allRecords: SalaryRecord[]) => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      const updated = [record, ...allRecords.filter((r) => r.id !== record.id)];
      setRecords(updated);
      saveAllToStorage(updated);
      setAutoSavedMsg(true);
      setTimeout(() => setAutoSavedMsg(false), 2000);
    }, 900);
  }, [saveAllToStorage]);

  const handleChange = (field: keyof SalaryRecord, value: string) => {
    setCurrent((prev) => {
      const next = { ...prev, [field]: value, updatedAt: new Date().toISOString() };
      triggerAutoSave(next, records);
      return next;
    });
    setManualSaved(false);
  };

  const handleManualSave = () => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    const updated = [current, ...records.filter((r) => r.id !== current.id)];
    setRecords(updated);
    saveAllToStorage(updated);
    setManualSaved(true);
    setTimeout(() => setManualSaved(false), 2000);
  };

  const handleNewRecord = () => {
    setCurrent(emptyRecord());
    setManualSaved(false);
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  const handleLoadRecord = (record: SalaryRecord) => {
    setCurrent(record);
    setManualSaved(false);
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  const handleDeleteRecord = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = records.filter((r) => r.id !== id);
    setRecords(updated);
    saveAllToStorage(updated);
    if (current.id === id) setCurrent(emptyRecord());
  };

  const handleDownloadPDF = () => {
    const slipHtml = slipRef.current?.innerHTML ?? "";
    const printWindow = window.open("", "_blank", "width=800,height=700");
    if (!printWindow) return;
    printWindow.document.write(`<!DOCTYPE html><html><head><title>MonthEarn — ${tr.salarySlipTitle} — ${current.name}</title><style>* { margin:0; padding:0; box-sizing:border-box; } body { background:#fff; } @media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }</style></head><body>${slipHtml}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 300);
  };

  const handleDownloadTXT = () => {
    const result = calculateSalary(current);
    const totalDays = getWorkingDays(current.salaryMonth);
    const monthLabel = current.salaryMonth ? new Date(current.salaryMonth + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "";
    const lines = [
      "========================================",
      `  ${tr.salarySlipTitle} — ${monthLabel.toUpperCase()}`,
      "========================================",
      current.companyName ? `Company     : ${current.companyName}` : "",
      `${tr.nameLabel.padEnd(12)}: ${current.name}`,
      `${tr.employeeIdLabel.padEnd(12)}: ${current.employeeId}`,
      `${tr.attendance.padEnd(12)}: ${current.presentDays || 0} / ${totalDays} ${tr.daysUnit}`,
      `${tr.date.padEnd(12)}: ${new Date(current.createdAt).toLocaleDateString("en-IN")}`,
      "----------------------------------------",
      tr.earningsLabel,
      `  ${tr.basicSalaryLabel.split("(")[0].trim().padEnd(18)}: ${formatINR(parseFloat(current.basicSalary) || 0)}`,
      `  ${tr.perDayRate.padEnd(18)}: ${formatINR(result.perDaySalary)}`,
      `  ${tr.earned} (${current.presentDays || 0} ${tr.daysUnit})`.padEnd(20) + `: ${formatINR(result.earnedBasic)}`,
      result.overtimePay > 0 ? `  ${tr.overtime} (${current.overtimeHours} ${tr.hrsUnit})`.padEnd(20) + `: ${formatINR(result.overtimePay)}` : "",
      `  ${tr.grossSalary.padEnd(18)}: ${formatINR(result.grossSalary)}`,
      tr.deductionsLabel,
      result.fineAmount > 0 ? `  ${tr.fine} (${current.fineHours} ${tr.hrsUnit})`.padEnd(20) + `: ${formatINR(result.fineAmount)}` : "",
      parseFloat(current.advance) > 0 ? `  ${tr.advance.padEnd(18)}: ${formatINR(parseFloat(current.advance))}` : "",
      `  ${tr.totalDeductions.padEnd(18)}: ${formatINR(result.totalDeductions)}`,
      "========================================",
      `  ${tr.netSalaryLabel.padEnd(18)}: ${formatINR(result.netSalary)}`,
      "========================================",
      current.notes ? `\n${tr.notes}: ${current.notes}` : "",
      `\n${tr.generatedBy}`,
    ].filter((l) => l !== "");
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `salary-${current.name || "slip"}-${current.salaryMonth || "draft"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const result = calculateSalary(current);
  const isValid = current.name.trim() !== "" && current.employeeId.trim() !== "" && parseFloat(current.basicSalary) > 0;

  const filteredRecords = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return records;
    return records.filter((r) => r.name.toLowerCase().includes(q) || r.companyName.toLowerCase().includes(q) || r.employeeId.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q));
  }, [records, search]);

  const currentLangInfo = LANGUAGES.find((l) => l.code === lang)!;
  const inp = "w-full px-3 py-2.5 rounded-xl border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent text-sm transition-all duration-200";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col transition-colors duration-300" style={{ fontFamily: "'Poppins', sans-serif" }}>

      {/* HEADER */}
      <header className="bg-primary text-primary-foreground shadow-lg sticky top-0 z-50">
        <div className="px-3 py-3 flex items-center gap-2">
          <button onClick={() => setSidebarOpen((o) => !o)} className="p-2 rounded-lg hover:bg-white/15 active:scale-95 transition-all duration-150 flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          </button>

          <div className="flex-shrink-0 hidden sm:block">
            <h1 className="text-base font-bold leading-none tracking-tight">MonthEarn</h1>
            <p className="text-primary-foreground/60 text-[10px] font-medium leading-none mt-0.5">{tr.appSubtitle}</p>
          </div>

          <div className="flex-1 mx-1 sm:mx-2">
            <div className="relative max-w-sm">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-foreground/50" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr.searchPlaceholder} className="w-full bg-white/15 border border-white/20 text-primary-foreground placeholder:text-primary-foreground/50 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:bg-white/20 transition-all duration-200" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {autoSavedMsg && <span className="text-xs text-primary-foreground/70 bg-white/10 px-2 py-1 rounded-lg hidden md:block">{tr.autoSaved}</span>}

            {/* Language Selector */}
            <div className="relative" ref={langRef}>
              <button onClick={() => setLangOpen((o) => !o)} className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-semibold px-2.5 py-1.5 rounded-xl transition-all duration-150 active:scale-95">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
                <span className="hidden sm:inline">{currentLangInfo.nativeLabel}</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6,9 12,15 18,9" /></svg>
              </button>
              {langOpen && (
                <div className="absolute top-full mt-1 right-0 w-48 bg-card border border-card-border rounded-xl shadow-xl z-50 py-1 overflow-hidden">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => changeLang(l.code)}
                      className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-muted transition-colors duration-100 ${lang === l.code ? "text-primary font-semibold bg-primary/5" : "text-foreground"}`}
                    >
                      <span>{l.nativeLabel}</span>
                      <span className="text-xs text-muted-foreground">{l.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Dark mode */}
            <button onClick={toggleDark} className="p-2 rounded-lg hover:bg-white/15 active:scale-95 transition-all duration-150" title={darkMode ? "Light mode" : "Dark mode"}>
              {darkMode ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
              )}
            </button>

            <button onClick={handleNewRecord} className="bg-white/15 hover:bg-white/25 active:scale-95 border border-white/20 text-sm font-semibold px-3 py-1.5 rounded-xl transition-all duration-150 hidden sm:flex items-center gap-1.5">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              {tr.newBtn}
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden" style={{ height: "calc(100vh - 57px)" }}>

        {/* SIDEBAR */}
        <aside className={`flex-shrink-0 border-r border-border bg-card overflow-y-auto transition-all duration-300 ease-in-out ${sidebarOpen ? "w-72 sm:w-80" : "w-0"}`} style={{ overflow: sidebarOpen ? "auto" : "hidden" }}>
          <div className="p-3 min-w-[280px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {tr.recordsLabel} {records.length > 0 && <span className="text-primary font-bold">({records.length})</span>}
              </span>
              <button onClick={handleNewRecord} className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-all duration-150 active:scale-95">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                {tr.newBtn}
              </button>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <div className="text-3xl mb-2">{search ? "🔍" : "📋"}</div>
                <p className="text-xs font-medium">{search ? tr.noRecordsFound : tr.noRecordsYet}</p>
                {!search && <p className="text-xs mt-1 opacity-70">{tr.createToBegin}</p>}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredRecords.map((record) => {
                  const res = calculateSalary(record);
                  const isActive = record.id === current.id;
                  return (
                    <div key={record.id} onClick={() => handleLoadRecord(record)} className={`group relative rounded-xl p-3 cursor-pointer border transition-all duration-200 hover:shadow-md active:scale-[0.98] ${isActive ? "bg-primary/10 border-primary/30 shadow-sm" : "bg-background border-border hover:border-primary/20 hover:bg-accent/30"}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-semibold truncate ${isActive ? "text-primary" : "text-foreground"}`}>{record.name || "Unnamed"}</p>
                          {record.companyName && <p className="text-xs text-muted-foreground truncate mt-0.5">{record.companyName}</p>}
                          <p className="text-xs text-muted-foreground mt-0.5">{record.employeeId || "No ID"}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-sm font-bold ${isActive ? "text-primary" : "text-foreground"}`}>{formatINR(res.netSalary)}</p>
                          <button onClick={(e) => handleDeleteRecord(record.id, e)} className="mt-1 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive/70 transition-all duration-150" title={tr.deleteTitle}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3,6 5,6 21,6" /><path d="M19,6l-1,14H6L5,6" /><path d="M10,11v6M14,11v6" /><path d="M9,6V4h6v2" /></svg>
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground/70 mt-2">{formatDateTime(record.updatedAt || record.createdAt)}</p>
                      {record.notes && <p className="text-xs text-muted-foreground mt-1 truncate italic">"{record.notes}"</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* MAIN */}
        <main className="flex-1 overflow-y-auto bg-background">
          <div className="max-w-4xl mx-auto px-4 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 space-y-4">

                {/* Company */}
                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.companyDetails}</h2>
                  <input type="text" value={current.companyName} onChange={(e) => handleChange("companyName", e.target.value)} placeholder={tr.companyNamePlaceholder} className={inp} />
                  <p className="text-xs text-muted-foreground mt-1.5">{tr.pdfTopHint}</p>
                </div>

                {/* Employee */}
                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.employeeDetails}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.nameLabel} <span className="text-destructive">{tr.required}</span></label>
                      <input type="text" value={current.name} onChange={(e) => handleChange("name", e.target.value)} placeholder={tr.namePlaceholder} className={inp} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.employeeIdLabel} <span className="text-destructive">{tr.required}</span></label>
                      <input type="text" value={current.employeeId} onChange={(e) => handleChange("employeeId", e.target.value)} placeholder={tr.employeeIdPlaceholder} className={inp} />
                    </div>
                  </div>
                </div>

                {/* Salary */}
                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.salaryDetails}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.basicSalaryLabel} <span className="text-destructive">{tr.required}</span></label>
                      <input type="number" value={current.basicSalary} onChange={(e) => handleChange("basicSalary", e.target.value)} placeholder={tr.basicSalaryPlaceholder} min="0" className={inp} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.salaryMonthLabel}</label>
                      <input type="month" value={current.salaryMonth} onChange={(e) => handleChange("salaryMonth", e.target.value)} className={inp} />
                      <p className="text-xs text-muted-foreground mt-1">{tr.workingDays}: <strong>{getWorkingDays(current.salaryMonth)}</strong></p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.presentDaysLabel}</label>
                      <input type="number" value={current.presentDays} onChange={(e) => handleChange("presentDays", e.target.value)} placeholder={tr.presentDaysPlaceholder} min="0" max="31" className={inp} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.advanceLabel}</label>
                      <input type="number" value={current.advance} onChange={(e) => handleChange("advance", e.target.value)} placeholder={tr.advancePlaceholder} min="0" className={inp} />
                    </div>
                  </div>
                </div>

                {/* Overtime & Fine */}
                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.overtimeFine}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.overtimeLabel}</label>
                      <input type="number" value={current.overtimeHours} onChange={(e) => handleChange("overtimeHours", e.target.value)} placeholder={tr.overtimePlaceholder} min="0" step="0.5" className={inp} />
                      {result.perHourRate > 0 && <p className="text-xs text-muted-foreground mt-1">{tr.ratePerHr}: {formatINR(result.perHourRate)}/{tr.hrsUnit}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">{tr.fineLabel}</label>
                      <input type="number" value={current.fineHours} onChange={(e) => handleChange("fineHours", e.target.value)} placeholder={tr.finePlaceholder} min="0" step="0.5" className={inp} />
                      {result.perHourRate > 0 && <p className="text-xs text-muted-foreground mt-1">{tr.ratePerHr}: {formatINR(result.perHourRate)}/{tr.hrsUnit}</p>}
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.notesLabel}</h2>
                  <textarea value={current.notes} onChange={(e) => handleChange("notes", e.target.value)} placeholder={tr.notesPlaceholder} rows={3} className={inp + " resize-none"} />
                  <p className="text-xs text-muted-foreground mt-1">{tr.notesPdfHint}</p>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button onClick={handleManualSave} disabled={!isValid} className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all duration-200 active:scale-[0.98] ${manualSaved ? "bg-green-500 text-white shadow-lg shadow-green-500/30" : isValid ? "bg-primary text-primary-foreground hover:opacity-90 shadow-md shadow-primary/25 hover:shadow-lg hover:shadow-primary/30" : "bg-muted text-muted-foreground cursor-not-allowed"}`}>
                    {manualSaved ? tr.savedBtn : tr.saveBtn}
                  </button>
                  <button onClick={handleDownloadPDF} disabled={!isValid} className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 ${isValid ? "bg-card border border-card-border text-foreground hover:bg-muted shadow-sm hover:shadow-md" : "bg-muted text-muted-foreground cursor-not-allowed"}`}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
                    PDF
                  </button>
                  <button onClick={handleDownloadTXT} disabled={!isValid} className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 ${isValid ? "bg-card border border-card-border text-foreground hover:bg-muted shadow-sm hover:shadow-md" : "bg-muted text-muted-foreground cursor-not-allowed"}`}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" /><line x1="12" y1="18" x2="12" y2="12" /><polyline points="9,15 12,18 15,15" /></svg>
                    TXT
                  </button>
                </div>
                {!isValid && <p className="text-xs text-muted-foreground text-center -mt-1">{tr.validationMsg}</p>}
              </div>

              {/* RIGHT PANEL */}
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-primary text-primary-foreground rounded-2xl p-5 shadow-lg shadow-primary/20">
                  <p className="text-primary-foreground/70 text-xs font-semibold uppercase tracking-widest">{tr.netSalaryLabel}</p>
                  <p className="text-4xl font-bold mt-2 tracking-tight">{formatINR(result.netSalary)}</p>
                  {current.name && <p className="text-primary-foreground/70 text-xs mt-2 font-medium">{current.name}{current.employeeId ? ` • ${current.employeeId}` : ""}</p>}
                  {autoSavedMsg && <div className="mt-3 text-xs bg-white/15 rounded-lg px-3 py-1.5 inline-block font-medium">✓ {tr.autoSaved}</div>}
                </div>

                <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-2">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{tr.breakdownLabel}</h3>

                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{tr.earningsLabel}</p>
                  <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-xl p-3 space-y-2 mb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-sm font-semibold text-green-800 dark:text-green-300">{tr.basicEarned}</span>
                        <p className="text-[11px] text-green-600 dark:text-green-500 mt-0.5">{formatINR(result.perDaySalary)}/{tr.dayUnit} × {current.presentDays || 0} {tr.daysUnit}</p>
                      </div>
                      <span className="text-sm font-bold text-green-700 dark:text-green-300">+{formatINR(result.earnedBasic)}</span>
                    </div>
                    {result.overtimePay > 0 && (
                      <div className="flex justify-between items-start border-t border-green-200 dark:border-green-800 pt-2">
                        <div>
                          <span className="text-sm font-semibold text-green-800 dark:text-green-300">{tr.overtime}</span>
                          <p className="text-[11px] text-green-600 dark:text-green-500 mt-0.5">{current.overtimeHours} {tr.hrsUnit} × {formatINR(result.perHourRate)}/{tr.hrsUnit}</p>
                        </div>
                        <span className="text-sm font-bold text-green-700 dark:text-green-300">+{formatINR(result.overtimePay)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center border-t border-green-300 dark:border-green-700 pt-2">
                      <span className="text-[10px] font-bold text-green-800 dark:text-green-300 uppercase tracking-wider">{tr.totalEarnings}</span>
                      <span className="text-sm font-bold text-green-700 dark:text-green-300">{formatINR(result.grossSalary)}</span>
                    </div>
                  </div>

                  {result.totalDeductions > 0 && (
                    <>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{tr.deductionsLabel}</p>
                      <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-3 space-y-2 mb-2">
                        {result.fineAmount > 0 && (
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-sm font-semibold text-red-800 dark:text-red-300">{tr.fine}</span>
                              <p className="text-[11px] text-red-600 dark:text-red-500 mt-0.5">{current.fineHours} {tr.hrsUnit} × {formatINR(result.perHourRate)}/{tr.hrsUnit}</p>
                            </div>
                            <span className="text-sm font-bold text-red-700 dark:text-red-300">-{formatINR(result.fineAmount)}</span>
                          </div>
                        )}
                        {parseFloat(current.advance) > 0 && (
                          <div className={`flex justify-between items-center ${result.fineAmount > 0 ? "border-t border-red-200 dark:border-red-800 pt-2" : ""}`}>
                            <span className="text-sm font-semibold text-red-800 dark:text-red-300">{tr.advance}</span>
                            <span className="text-sm font-bold text-red-700 dark:text-red-300">-{formatINR(parseFloat(current.advance))}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center border-t border-red-300 dark:border-red-700 pt-2">
                          <span className="text-[10px] font-bold text-red-800 dark:text-red-300 uppercase tracking-wider">{tr.totalDeductions}</span>
                          <span className="text-sm font-bold text-red-700 dark:text-red-300">-{formatINR(result.totalDeductions)}</span>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex justify-between items-center bg-primary/10 rounded-xl px-4 py-3 border border-primary/20">
                    <span className="text-sm font-bold text-foreground">{tr.netSalary}</span>
                    <span className="text-lg font-bold text-primary">{formatINR(result.netSalary)}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground text-center pt-0.5">
                    {formatINR(result.grossSalary)}{result.totalDeductions > 0 ? ` − ${formatINR(result.totalDeductions)}` : ""} = {formatINR(result.netSalary)}
                  </p>
                </div>

                {current.name && (
                  <div className="bg-card border border-card-border rounded-2xl p-4 shadow-sm">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">{tr.recordInfo}</p>
                    <p className="text-xs text-muted-foreground">{tr.createdAt}: {formatDateTime(current.createdAt)}</p>
                    {current.updatedAt !== current.createdAt && <p className="text-xs text-muted-foreground mt-0.5">{tr.updatedAt}: {formatDateTime(current.updatedAt)}</p>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Hidden PDF Slip */}
      <div ref={slipRef} style={{ position: "absolute", top: "-9999px", left: "-9999px", pointerEvents: "none" }}>
        <SalarySlip record={current} result={result} lang={lang} />
      </div>
    </div>
  );
}
