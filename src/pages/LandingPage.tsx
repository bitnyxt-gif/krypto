import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, BrainCircuit, FileSignature } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function LandingPage() {
  return (
    <div className="flex-1 overflow-y-auto w-full">
      <div className="mx-auto max-w-5xl px-6 py-20 animate-fade-in">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <h1 className="font-serif text-5xl font-bold leading-tight tracking-tight text-slate-900">
            Professional Crypto Tax Reporting for Pakistani Traders
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            BitNyxt Krypto Ledger translates Binance and HTX exports into FBR-friendly 
            Annex-F format using official SBP reference rates. 100% locally in your browser.
          </p>
          
          <div className="pt-8">
            <Button asChild size="lg" className="rounded-full px-8 text-sm font-bold shadow-lg shadow-emerald-900/20 bg-emerald-500 hover:bg-emerald-400">
              <Link to="/krypto-ledger/import">Start Local Calculation</Link>
            </Button>
            <p className="text-xs text-slate-400 mt-4 font-mono uppercase tracking-wider">
              Your trade data never leaves your device
            </p>
          </div>
        </div>

        <div className="mt-24 grid md:grid-cols-3 gap-8 border-t border-slate-200 pt-16">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-6 border border-emerald-100">
              <Shield className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-lg text-slate-900">Absolute Privacy</h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              We don't want your data. All CSV parsing and FIFO cost-basis math runs 
              client-side. No databases, no backend uploads.
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-6 border border-emerald-100">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-lg text-slate-900">FIFO Accuracy</h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              Automated First-In-First-Out (FIFO) consumption tracking with daily 
              State Bank of Pakistan (SBP) USD to PKR conversion rates.
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-6 border border-emerald-100">
              <FileSignature className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-lg text-slate-900">Annex-F Ready</h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              Generate segregated tax reports grouped by Pakistan Fiscal Year, giving 
              your consultant exactly what they need for Iris filing.
            </p>
          </div>
        </div>
        
        <div className="mt-24 bg-slate-50 rounded-2xl p-8 text-center text-xs text-slate-500 border border-slate-200">
          <p><strong>Disclaimer:</strong> BitNyxt Krypto Ledger provides tax-preparation software, not legal or financial advice. We do not guarantee FBR compliance. Please consult a certified tax professional in Pakistan.</p>
        </div>
      </div>
    </div>
  );
}
