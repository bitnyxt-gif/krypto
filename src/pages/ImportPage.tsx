import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileText, AlertCircle, Play, Download, Database } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '../components/ui/card';
import { parseCsvTrades } from '../lib/parser';
import { ExchangeType } from '../lib/tax/schema';
import { calculateFIFO } from '../lib/tax/fifo';
import { useAppContext } from '../App';
import extractHeaders from 'papaparse'; // Or use papaparse direct

const SAMPLE_BINANCE = `Date(UTC),Market,Type,Price,Amount,Total,Fee,Fee Coin
2023-01-15 10:00:00,BTCUSDT,BUY,21000,0.5,10500,10.5,USDT
2024-02-10 09:15:00,BTCUSDT,SELL,48000,0.2,9600,9.6,USDT`;

const SAMPLE_HTX = `Time,Pair,Direction,Deal Price,Filled Volume,Total,Fee,Fee Coin
2022-03-10 10:00:00,btcusdt,buy,39000,1.0,39000,39.0,USDT
2023-01-20 09:15:00,btcusdt,sell,21500,0.5,10750,10.75,USDT`;

export default function ImportPage() {
  const navigate = useNavigate();
  const { setTrades, setEvents, setSkippedRows, setFifoSkipped, customSbpRates, setCustomSbpRates, clearSession } = useAppContext();
  const [exchange, setExchange] = useState<ExchangeType>('binance');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [mappingNeeded, setMappingNeeded] = useState(false);
  const [rawCsvText, setRawCsvText] = useState<string>('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setMappingNeeded(false);
    }
  };

  const handleSbpUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json = JSON.parse(e.target?.result as string);
          if (!Array.isArray(json)) throw new Error("Root must be an array");
          // Validate
          const validated = json.map((row: any) => {
             if (!row.date || typeof row.usdPkrRate !== 'number' || !row.source) {
                throw new Error("Each row must have date (YYYY-MM-DD), usdPkrRate (number), and source (string)");
             }
             return { date: row.date, rate: row.usdPkrRate, source: row.source };
          });
          validated.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          setCustomSbpRates(validated);
          alert(`Successfully loaded ${validated.length} custom SBP rates.`);
        } catch (err: any) {
          alert("Invalid SBP JSON: " + err.message);
        }
      };
      reader.readAsText(e.target.files[0]);
    }
  };

  const processText = (text: string, manualMapping?: Record<string, string>) => {
    try {
      const result = parseCsvTrades(text, exchange, manualMapping);
      
      if (result.trades.length === 0) {
        throw new Error("No valid crypto trades found in this file.");
      }

      // Sort chronologically
      result.trades.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      
      const fifoResult = calculateFIFO(result.trades, customSbpRates);
      
      setTrades(result.trades);
      setEvents(fifoResult.events);
      setSkippedRows(result.skipped);
      setFifoSkipped(fifoResult.fifoSkipped);
      
      navigate('/krypto-ledger/preview');
    } catch (err: any) {
      if (err.message && err.message.startsWith('MISSING_MAPPING')) {
         const headers = JSON.parse(err.message.split(':')[1]);
         setCsvHeaders(headers);
         setRawCsvText(text);
         setMappingNeeded(true);
      } else {
         setError(err.message || "Failed to parse CSV file. Please ensure it matches the selected exchange format.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcess = () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      processText(e.target?.result as string);
    };
    reader.onerror = () => {
      setError("Failed to read file.");
      setIsProcessing(false);
    };
    reader.readAsText(file);
  };

  const executeMapping = () => {
      if (!mapping.date || !mapping.asset || !mapping.side || !mapping.amount || !mapping.price) {
          setError("Please map all required fields (*).");
          return;
      }
      setIsProcessing(true);
      setError(null);
      processText(rawCsvText, mapping);
  };

  const loadDemo = () => {
      clearSession();
      setExchange('binance');
      const blob = new Blob([SAMPLE_BINANCE], { type: 'text/csv' });
      const f = new File([blob], "demo-binance.csv", { type: "text/csv" });
      setFile(f);
      setIsProcessing(true);
      setTimeout(() => processText(SAMPLE_BINANCE), 500); // slight delay for visual
  };

  const downloadSample = (type: string) => {
     let content = type === 'binance' ? SAMPLE_BINANCE : SAMPLE_HTX;
     const blob = new Blob([content], { type: 'text/csv' });
     const url = URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = url;
     a.download = `sample-${type}.csv`;
     a.click();
  };

  return (
    <div className="flex-1 overflow-y-auto w-full bg-slate-50 flex flex-col md:flex-row">
      <div className="flex-1 mx-auto max-w-2xl px-6 py-12 animate-fade-in">
        <div className="mb-6 text-center pt-2">
          <h1 className="font-serif text-3xl font-bold text-slate-900 mb-2">Import Trade History</h1>
          <p className="text-sm font-medium text-slate-500">All logic runs securely in your local browser memory.</p>
        </div>

        {mappingNeeded ? (
           <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
             <CardHeader className="bg-amber-50/50 border-b border-amber-100 pb-5">
               <CardTitle className="text-sm font-bold text-slate-800">Map CSV Columns</CardTitle>
               <CardDescription className="text-xs font-medium text-slate-500">We couldn't automatically detect columns. Please map them manually.</CardDescription>
             </CardHeader>
             <CardContent className="pt-6 space-y-4">
               {['date', 'asset', 'side', 'amount', 'price', 'fee'].map((field) => (
                  <div key={field} className="flex justify-between items-center text-sm">
                     <span className="font-bold text-slate-600 capitalize w-24">
                        {field} {field !== 'fee' && <span className="text-rose-500">*</span>}
                     </span>
                     <select 
                       className="flex-1 border p-2 rounded text-slate-700 bg-slate-50"
                       value={mapping[field] || ""}
                       onChange={(e) => setMapping({...mapping, [field]: e.target.value})}
                     >
                       <option value="">-- Ignore / Select --</option>
                       {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                     </select>
                  </div>
               ))}
               {error && <p className="text-xs text-rose-500 font-bold">{error}</p>}
             </CardContent>
             <CardFooter className="flex justify-between p-6 bg-slate-50 border-t border-slate-100">
               <button onClick={() => setMappingNeeded(false)} className="px-4 py-2 border rounded text-xs font-bold bg-white text-slate-600">Cancel</button>
               <button onClick={executeMapping} className="px-6 py-2 bg-emerald-500 text-white rounded text-xs font-bold">Process Mapping</button>
             </CardFooter>
           </Card>
        ) : (
          <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-5">
              <CardTitle className="text-sm font-bold text-slate-800">Select Exchange Export</CardTitle>
              <CardDescription className="text-xs font-medium text-slate-500">Choose the format to activate the correct local parser.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4 mb-6">
                {(['binance', 'htx', 'generic'] as const).map((ex) => (
                  <label 
                    key={ex} 
                    className={`flex flex-col items-center justify-center rounded border p-4 cursor-pointer transition-colors ${
                      exchange === ex 
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-[inset_0_0_0_1px_#059669]' 
                        : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                    }`}
                  >
                    <input 
                      type="radio" 
                      name="exchange" 
                      className="sr-only" 
                      checked={exchange === ex} 
                      onChange={() => setExchange(ex)}
                    />
                    <span className="font-bold text-xs uppercase tracking-wider">{ex}</span>
                  </label>
                ))}
              </div>

              <div className="mt-4 border border-dashed border-slate-300 rounded-lg p-10 text-center bg-slate-50 hover:bg-slate-100 transition-colors relative">
                <input 
                  type="file" 
                  accept=".csv"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {file ? (
                  <div className="flex flex-col items-center space-y-2">
                    <div className="w-12 h-12 bg-white rounded-lg shadow-sm border border-slate-200 flex items-center justify-center mb-1 text-emerald-600">
                      <FileText className="w-6 h-6" />
                    </div>
                    <span className="font-bold text-sm text-slate-800">{file.name}</span>
                    <span className="text-[10px] font-medium text-slate-400">{(file.size / 1024).toFixed(2)} KB</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-2 text-slate-500">
                    <div className="w-12 h-12 bg-white rounded-lg border border-slate-200 flex items-center justify-center mb-1 shadow-sm">
                      <UploadCloud className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="font-bold text-sm text-slate-700">Click or Drag CSV to mount</p>
                  </div>
                )}
              </div>

              {error && (
                <div className="mt-6 bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded text-xs flex items-start space-x-3">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-medium">{error}</p>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-between p-6 bg-slate-50/50 border-t border-slate-100 flex-col sm:flex-row gap-3">
              <button onClick={loadDemo} className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded text-xs font-bold transition-colors w-full sm:w-auto">
                 <Play className="w-3 h-3 text-emerald-500" /> Load Demo
              </button>
              <button 
                onClick={handleProcess} 
                disabled={!file || isProcessing}
                className="px-6 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded text-xs font-bold transition-colors shadow-sm w-full sm:w-auto"
              >
                {isProcessing ? 'PROCESSING...' : 'PROCESS LOCALLY'}
              </button>
            </CardFooter>
          </Card>
        )}
      </div>

      {/* Sidebar Tools */}
      <div className="w-full md:w-64 bg-slate-100/50 border-l border-slate-200 p-6 space-y-6">
         <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">Download Samples</h3>
            <div className="space-y-2">
               <button onClick={() => downloadSample('binance')} className="w-full flex items-center justify-between p-2 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors text-xs text-slate-600 font-medium shadow-sm">
                 Binance Demo CSV <Download className="w-3 h-3" />
               </button>
               <button onClick={() => downloadSample('htx')} className="w-full flex items-center justify-between p-2 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors text-xs text-slate-600 font-medium shadow-sm">
                 HTX Demo CSV <Download className="w-3 h-3" />
               </button>
            </div>
         </div>

         <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">SBP Rates Setting</h3>
            <div className="bg-white p-3 rounded border border-slate-200 shadow-sm relative overflow-hidden">
               <Database className="w-16 h-16 absolute -right-4 -bottom-4 text-emerald-50 opacity-50" />
               <p className="text-[10px] text-slate-500 mb-2 font-medium relative z-10">Current Base: {customSbpRates ? `${customSbpRates.length} Custom JSON Rate(s)` : 'Bundled Sample Data'}</p>
               <div className="relative z-10">
                  <label className="text-[10px] font-bold text-emerald-600 cursor-pointer hover:underline uppercase inline-block">
                     [+] Upload Full SBP JSON
                     <input type="file" accept=".json" onChange={handleSbpUpload} className="hidden" />
                  </label>
                  {customSbpRates && (
                     <button onClick={() => setCustomSbpRates(null)} className="block mt-2 text-[10px] text-rose-500 hover:underline">Revert to Sample Data</button>
                  )}
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
