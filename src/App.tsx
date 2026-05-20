import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Trade, TaxableEvent, SkippedRow } from './lib/tax/schema';

// Pages
import LandingPage from './pages/LandingPage';
import ImportPage from './pages/ImportPage';
import PreviewPage from './pages/PreviewPage';
import ReportPage from './pages/ReportPage';

interface AppContextType {
  trades: Trade[];
  setTrades: React.Dispatch<React.SetStateAction<Trade[]>>;
  events: TaxableEvent[];
  setEvents: React.Dispatch<React.SetStateAction<TaxableEvent[]>>;
  skippedRows: SkippedRow[];
  setSkippedRows: React.Dispatch<React.SetStateAction<SkippedRow[]>>;
  fifoSkipped: SkippedRow[];
  setFifoSkipped: React.Dispatch<React.SetStateAction<SkippedRow[]>>;
  taxRatePct: number;
  setTaxRatePct: React.Dispatch<React.SetStateAction<number>>;
  paymentStatus: "locked" | "unlocked";
  setPaymentStatus: React.Dispatch<React.SetStateAction<"locked"| "unlocked">>;
  customSbpRates: { rate: number; source: string; date: string }[] | null;
  setCustomSbpRates: React.Dispatch<React.SetStateAction<{ rate: number; source: string; date: string }[] | null>>;
  clearSession: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppProvider");
  return ctx;
}

export default function App() {
  const [trades, setTrades] = useState<Trade[]>(() => {
    const saved = sessionStorage.getItem('bk_trades');
    return saved ? JSON.parse(saved) : [];
  });
  const [events, setEvents] = useState<TaxableEvent[]>(() => {
    const saved = sessionStorage.getItem('bk_events');
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed.map((e: any) => ({
        ...e,
        dateSold: new Date(e.dateSold),
        matchedLots: e.matchedLots.map((l: any) => ({ ...l, dateAcquired: new Date(l.dateAcquired) }))
      }));
    }
    return [];
  });
  const [skippedRows, setSkippedRows] = useState<SkippedRow[]>(() => {
    const saved = sessionStorage.getItem('bk_skipped');
    return saved ? JSON.parse(saved) : [];
  });
  const [fifoSkipped, setFifoSkipped] = useState<SkippedRow[]>(() => {
    const saved = sessionStorage.getItem('bk_fifoSkipped');
    return saved ? JSON.parse(saved) : [];
  });
  const [taxRatePct, setTaxRatePct] = useState(() => {
    const saved = sessionStorage.getItem('bk_taxRate');
    return saved ? parseFloat(saved) : 15.0;
  });
  const [paymentStatus, setPaymentStatus] = useState<"locked" | "unlocked">("locked");
  const [customSbpRates, setCustomSbpRates] = useState<{ rate: number; source: string; date: string }[] | null>(() => {
     const saved = sessionStorage.getItem('bk_customSbp');
     return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    sessionStorage.setItem('bk_trades', JSON.stringify(trades));
    sessionStorage.setItem('bk_events', JSON.stringify(events));
    sessionStorage.setItem('bk_skipped', JSON.stringify(skippedRows));
    sessionStorage.setItem('bk_fifoSkipped', JSON.stringify(fifoSkipped));
    sessionStorage.setItem('bk_taxRate', taxRatePct.toString());
    if (customSbpRates) {
       sessionStorage.setItem('bk_customSbp', JSON.stringify(customSbpRates));
    } else {
       sessionStorage.removeItem('bk_customSbp');
    }
  }, [trades, events, skippedRows, fifoSkipped, taxRatePct, customSbpRates]);

  const clearSession = () => {
    sessionStorage.clear();
    setTrades([]);
    setEvents([]);
    setSkippedRows([]);
    setFifoSkipped([]);
    setCustomSbpRates(null);
  };

  return (
    <AppContext.Provider value={{ trades, setTrades, events, setEvents, skippedRows, setSkippedRows, fifoSkipped, setFifoSkipped, taxRatePct, setTaxRatePct, paymentStatus, setPaymentStatus, customSbpRates, setCustomSbpRates, clearSession }}>
      <BrowserRouter>
        <div className="h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-hidden">
          {/* Top Navigation Bar */}
          <nav className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-4 md:px-8 flex-shrink-0">
            <Link to="/krypto-ledger" className="flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-600 rounded flex items-center justify-center">
                <div className="w-4 h-4 border-2 border-white rotate-45"></div>
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-800">
                BitNyxt <span className="text-emerald-600">Krypto Ledger</span>
              </span>
            </Link>
            <div className="hidden md:flex items-center gap-6">
              <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-semibold border border-emerald-100">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 4.925-3.467 9.47-9.065 11.466a.25.25 0 01-.169 0c-5.598-1.994-9.066-6.54-9.066-11.465 0-.682.057-1.35.166-2.001zm11.548 4.276a.75.75 0 00-1.06-1.06l-4.154 4.155-1.54-1.54a.75.75 0 00-1.06 1.06l2.07 2.07a.75.75 0 001.06 0l4.684-4.685z" clipRule="evenodd" />
                </svg>
                Local-Only Processing Active
              </div>
              <div className="flex gap-1 text-sm font-medium text-slate-500">
                <Link to="/krypto-ledger/preview" className="px-3 py-2 border-b-2 border-transparent hover:text-emerald-600 hover:border-emerald-600 transition-colors">Preview</Link>
                <Link to="/krypto-ledger/report" className="px-3 py-2 border-b-2 border-transparent hover:text-emerald-600 hover:border-emerald-600 transition-colors">Reports</Link>
              </div>
            </div>
          </nav>
          
          {/* Main Workspace */}
          <main className="flex-1 flex overflow-hidden">
            <Routes>
              <Route path="/" element={<Navigate to="/krypto-ledger" replace />} />
              <Route path="/krypto-ledger" element={<LandingPage />} />
              <Route path="/krypto-ledger/import" element={<ImportPage />} />
              <Route path="/krypto-ledger/preview" element={<PreviewPage />} />
              <Route path="/krypto-ledger/report" element={<ReportPage />} />
            </Routes>
          </main>

          {/* Regulatory Footer */}
          <footer className="h-12 bg-white border-t border-slate-200 px-4 md:px-8 flex items-center justify-between text-[10px] text-slate-400 flex-shrink-0">
            <div className="flex gap-4">
              <span>BitNyxt Krypto Ledger v1.0.4-beta</span>
              <span className="font-bold text-slate-500 hidden sm:inline">DISCLAIMER: NOT TAX ADVICE</span>
              <span className="hidden md:inline">All calculations performed in your memory heap (local client).</span>
            </div>
            <div className="flex items-center gap-1 font-medium">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
              <span className="text-slate-600">SBP Dataset: {customSbpRates ? 'Custom Loaded' : 'Sample Fixture'}</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AppContext.Provider>
  );
}
