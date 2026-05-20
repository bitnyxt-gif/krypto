import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Decimal from 'decimal.js';
import { AlertCircle, Download, Copy, Play } from 'lucide-react';
import { useAppContext } from '../App';

export default function PreviewPage() {
  const navigate = useNavigate();
  const { trades, events, skippedRows, fifoSkipped, taxRatePct, setTaxRatePct, customSbpRates } = useAppContext();
  const [selectedFY, setSelectedFY] = useState<string>('');

  // Redirect if no data
  if (trades.length === 0 && skippedRows.length === 0) {
    navigate('/krypto-ledger/import');
    return null;
  }

  // Group by FY
  const fySummary = useMemo(() => {
    const summary: Record<string, { gain: Decimal, loss: Decimal, proceeds: Decimal }> = {};
    for (const ev of events) {
      if (!summary[ev.fiscalYear]) {
        summary[ev.fiscalYear] = { gain: new Decimal(0), loss: new Decimal(0), proceeds: new Decimal(0) };
      }
      const pkr = new Decimal(ev.capitalGainPKR);
      if (pkr.gt(0)) {
        summary[ev.fiscalYear].gain = summary[ev.fiscalYear].gain.plus(pkr);
      } else {
        summary[ev.fiscalYear].loss = summary[ev.fiscalYear].loss.plus(pkr);
      }
      summary[ev.fiscalYear].proceeds = summary[ev.fiscalYear].proceeds.plus(new Decimal(ev.proceedsPKR));
    }
    return summary;
  }, [events]);

  const sortedFY = Object.keys(fySummary).sort();
  const latestFYRaw = sortedFY[sortedFY.length - 1];
  
  const activeFY = selectedFY || latestFYRaw;
  const summary = activeFY && fySummary[activeFY] ? fySummary[activeFY] : { gain: new Decimal(0), loss: new Decimal(0), proceeds: new Decimal(0) };
  
  const totalGainForLatest = summary.gain.plus(summary.loss);
  const isNetPositive = totalGainForLatest.gte(0);
  const taxEst = isNetPositive ? totalGainForLatest.mul(taxRatePct / 100) : new Decimal(0);

  const formatPKR = (val: string | Decimal) => {
    return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(Number(val));
  };
  
  const formatNum = (val: string) => {
    return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 6 }).format(Number(val));
  };

  const hasWarnings = skippedRows.length > 0 || fifoSkipped.length > 0;

  const exportAuditCSV = () => {
    const rows = [
      ["Date Sold", "Asset", "Qty Sold", "Proceeds (PKR)", "Cost Basis (PKR)", "Gain/Loss (PKR)", "Sell Rate", "Fiscal Year", "Matched Buy Date", "Matched Rate", "Matched Qty", "Matched Cost (PKR)"]
    ];
    
    for (const ev of events) {
       for (const lot of ev.matchedLots) {
          rows.push([
            ev.dateSold.toISOString().split('T')[0],
            ev.asset,
            ev.amountSold,
            ev.proceedsPKR,
            ev.costBasisPKR,
            ev.capitalGainPKR,
            ev.sbpRate,
            ev.fiscalYear,
            lot.dateAcquired.toISOString().split('T')[0],
            lot.buySbpDate,
            lot.amount,
            lot.costBasisPKR
          ]);
       }
    }
    
    // Also append warnings to CSV
    if (fifoSkipped.length > 0 || skippedRows.length > 0) {
      rows.push([]);
      rows.push(["WARNINGS"]);
      rows.push(["Row", "Reason"]);
      skippedRows.forEach(s => rows.push([s.row.toString(), s.reason]));
      fifoSkipped.forEach(f => rows.push([f.row.toString(), f.reason]));
    }

    const csvContent = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BitNyxt_Audit_Ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = () => {
    const text = `BitNyxt Ledger Summary\nFiscal Year: ${activeFY}\nNet Capital Gain: Rs. ${formatPKR(totalGainForLatest)}\nGross Proceeds: Rs. ${formatPKR(summary.proceeds)}\nEst Tax Liability (${taxRatePct}%): Rs. ${formatPKR(taxEst)}`;
    navigator.clipboard.writeText(text);
    alert("Summary copied to clipboard!");
  };

  return (
    <div className="flex-1 flex overflow-hidden w-full">
      {/* Sidebar Controls */}
      <aside className="w-64 border-r border-slate-200 bg-slate-50/50 p-6 hidden md:flex flex-col gap-8 overflow-y-auto">
        <section>
          <h3 className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-4">Calculation Parameters</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Cost Basis Method</label>
              <div className="bg-white border border-slate-200 rounded px-3 py-2 text-sm text-slate-800 shadow-sm">First-In First-Out (FIFO)</div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Fiscal Year</label>
              <select 
                className="w-full bg-white border border-slate-200 rounded px-2 py-2 text-sm text-slate-800 shadow-sm outline-none"
                value={activeFY}
                onChange={(e) => setSelectedFY(e.target.value)}
              >
                {sortedFY.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                {sortedFY.length === 0 && <option>N/A</option>}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Est. Tax Rate (%)</label>
              <input 
                type="number" 
                min="0" max="100" step="0.1"
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-sm text-slate-800 shadow-sm outline-none"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Base Currency</label>
              <div className="bg-white border border-slate-200 rounded px-3 py-2 text-[10px] text-slate-800 shadow-sm">
                PKR ({customSbpRates ? 'Custom JSON SBP' : 'Sample SBP Data'})
              </div>
            </div>
          </div>
        </section>
        
        <div className="mt-auto pt-8 space-y-3">
          <button onClick={exportAuditCSV} className="w-full flex justify-center items-center gap-2 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded text-xs font-bold transition-colors shadow-sm">
            <Download className="w-3 h-3" />
            Export Audit CSV
          </button>
          
          <div className="p-4 bg-emerald-900 rounded-xl text-white shadow-lg relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-emerald-700 opacity-20 rounded-full"></div>
            <p className="text-xs font-medium opacity-80 mb-2 italic underline text-emerald-200">Annex-F Style Draft</p>
            <p className="text-sm font-bold mb-4">Draft Compliance Report</p>
            <button 
              onClick={() => navigate('/krypto-ledger/report')}
              className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded text-xs font-bold transition-colors">
              Open Draft Report
            </button>
          </div>
        </div>
      </aside>

      {/* Content Area */}
      <div className="flex-1 p-8 flex flex-col gap-6 overflow-y-auto bg-white/50">
        
        <div className="flex justify-between items-center bg-white px-6 py-4 rounded-xl border border-slate-200 shadow-sm flex-shrink-0">
           <div>
             <h2 className="font-serif text-xl font-bold text-slate-900">Diagnostic Preview</h2>
             <p className="text-xs text-slate-500 mt-1 md:hidden">Processed locally. See desktop for filters.</p>
           </div>
           <button onClick={copySummary} className="hidden sm:flex items-center gap-2 text-emerald-600 hover:text-emerald-700 font-bold text-xs bg-emerald-50 px-3 py-2 rounded transition-colors group">
             <Copy className="w-3 h-3 group-hover:scale-110 transition-transform" />
             Copy Summary
           </button>
        </div>

        {!customSbpRates && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-start gap-3 flex-shrink-0">
             <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
             <div>
               <h4 className="font-bold text-sm text-rose-900">Sample SBP Rates Loaded</h4>
               <p className="text-xs mt-1 text-rose-700/80">
                 Replace with full historical SBP data JSON on the Import pane before using this report for tax preparation. Data generated with sample rates is inaccurate for real filings.
               </p>
             </div>
          </div>
        )}

        {hasWarnings && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3 flex-shrink-0">
             <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
             <div>
               <h4 className="font-bold text-sm text-amber-900">Import Warnings Detected</h4>
               <p className="text-xs mt-1 text-amber-700/80 mb-2">
                 {skippedRows.length} rows skipped during CSV parsing. {fifoSkipped.length} trade operations encountered calculation errors (e.g., missing historical SBP rates).
               </p>
               <details className="text-xs cursor-pointer">
                 <summary className="font-semibold text-amber-800 hover:text-amber-900 transition-colors">View details</summary>
                 <ul className="list-disc pl-4 mt-2 space-y-1">
                   {skippedRows.slice(0, 5).map((r, i) => <li key={`skip-${i}`}>Row {r.row}: {r.reason}</li>)}
                   {fifoSkipped.slice(0, 5).map((r, i) => <li key={`fifo-${i}`}>Error (Row ~{r.row}): {r.reason}</li>)}
                   {(skippedRows.length + fifoSkipped.length) > 10 && <li>...plus more warnings (view in CSV export).</li>}
                 </ul>
               </details>
             </div>
          </div>
        )}

        {/* Key Stats Summary */}
        {activeFY ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-shrink-0">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <p className="text-xs font-medium text-slate-500 mb-1">Net Capital {isNetPositive ? 'Gain' : 'Loss'} (FY)</p>
              <p className="text-2xl font-bold text-slate-900">Rs. {formatPKR(totalGainForLatest)}</p>
              <p className={`text-[10px] mt-1 font-bold ${isNetPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                {isNetPositive ? '+' : ''}{activeFY}
              </p>
            </div>
            <div className="bg-white p-6 rounded-xl border border-emerald-100 shadow-sm relative overflow-hidden ring-1 ring-emerald-500/10">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                 <svg className="w-12 h-12 text-emerald-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 1-1-1m0 0v-8m0 0z"></path></svg>
              </div>
              <p className="text-xs font-medium text-emerald-800 mb-1">Est. Tax Liability ({taxRatePct}%)</p>
              <p className="text-2xl font-bold text-emerald-900">Rs. {formatPKR(taxEst)}</p>
              <p className="text-[10px] text-emerald-700/80 mt-1 font-medium">For review by a qualified tax professional</p>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <p className="text-xs font-medium text-slate-500 mb-1">Gross Proceeds (FY)</p>
              <p className="text-2xl font-bold text-slate-900">Rs. {formatPKR(summary.proceeds)}</p>
              <p className="text-[10px] text-slate-400 mt-1 font-medium">{events.filter(e => e.fiscalYear === activeFY).length} Taxable Events</p>
            </div>
          </div>
        ) : (
          <div className="bg-emerald-50 text-emerald-800 p-8 rounded-xl border border-emerald-200 flex flex-col items-center justify-center space-y-4 text-center">
            <Play className="w-10 h-10 text-emerald-400" />
            <div>
              <p className="font-bold text-lg">No Taxable Events Found</p>
              <p className="text-sm mt-1 opacity-80">This ledger contains no completed 'sell' events, or the data was filtered out. Import a different CSV to see calculations.</p>
            </div>
            <button onClick={() => navigate('/krypto-ledger/import')} className="px-4 py-2 mt-4 bg-white border border-emerald-300 text-emerald-700 rounded font-bold text-xs shadow-sm hover:bg-emerald-100 transition-colors">
              Upload New CSV
            </button>
          </div>
        )}

        {/* Detailed Audit Table */}
        {events.length > 0 && activeFY && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex-1 flex flex-col overflow-hidden min-h-[400px]">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white flex-shrink-0">
              <h2 className="font-bold text-sm text-slate-800">Trade Ledger History ({activeFY})</h2>
              <div className="flex gap-2">
                <span className="px-2 py-1 rounded bg-slate-100 text-[10px] font-bold text-slate-500">
                  {trades.length} SOURCE ROWS CALC
                </span>
              </div>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider sticky top-0 z-10 shadow-sm shadow-slate-200/50">
                  <tr>
                    <th className="px-6 py-3 whitespace-nowrap bg-slate-50">Date / Time (UTC)</th>
                    <th className="px-6 py-3 whitespace-nowrap bg-slate-50">Asset</th>
                    <th className="px-6 py-3 text-right whitespace-nowrap bg-slate-50">Qty Sold</th>
                    <th className="px-6 py-3 text-right whitespace-nowrap bg-slate-50">Cost (PKR)</th>
                    <th className="px-6 py-3 text-right whitespace-nowrap bg-slate-50">Proceeds (PKR)</th>
                    <th className="px-6 py-3 text-right whitespace-nowrap bg-slate-50">Gain/Loss (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {events.filter(e => e.fiscalYear === activeFY).slice(-15).reverse().map((ev, i) => {
                    const gain = new Decimal(ev.capitalGainPKR);
                    const isGain = gain.gte(0);
                    
                    return (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="px-6 py-3 font-mono text-xs whitespace-nowrap">{ev.dateSold.toISOString().replace('T', ' ').substring(0, 16)}</td>
                        <td className="px-6 py-3 font-semibold whitespace-nowrap text-slate-700">{ev.asset}</td>
                        <td className="px-6 py-3 text-right font-mono text-xs whitespace-nowrap">{formatNum(ev.amountSold)}</td>
                        <td className="px-6 py-3 text-right text-slate-400 font-mono text-xs whitespace-nowrap">{formatPKR(ev.costBasisPKR)}</td>
                        <td className="px-6 py-3 text-right font-medium font-mono text-xs whitespace-nowrap text-slate-700">{formatPKR(ev.proceedsPKR)}</td>
                        <td className={`px-6 py-3 text-right font-bold text-xs whitespace-nowrap ${isGain ? 'text-emerald-600' : 'text-rose-500'}`}>
                          {isGain ? '+' : ''}{formatPKR(ev.capitalGainPKR)}
                        </td>
                      </tr>
                    );
                  })}
                  {events.filter(e => e.fiscalYear === activeFY).length > 15 && (
                    <tr className="hover:bg-slate-50/50 bg-slate-50/20">
                      <td className="px-6 py-3 font-mono text-xs italic text-slate-400 text-center" colSpan={6}>
                        {events.filter(e => e.fiscalYear === activeFY).length - 15} additional entries accessible via CSV Export or Full PDF Report &rarr;
                      </td>
                    </tr>
                  )}
                  {events.filter(e => e.fiscalYear === activeFY).length === 0 && (
                     <tr>
                        <td className="px-6 py-8 text-center text-sm text-slate-500" colSpan={6}>
                          No transactions found in this fiscal year.
                        </td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
