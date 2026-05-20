import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Download, ShieldCheck } from 'lucide-react';
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import Decimal from 'decimal.js';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { useAppContext } from '../App';

export default function ReportPage() {
  const navigate = useNavigate();
  const { trades, events, skippedRows, fifoSkipped, customSbpRates, taxRatePct } = useAppContext();
  const [isExporting, setIsExporting] = useState(false);

  if (trades.length === 0) {
    navigate('/krypto-ledger/import');
    return null;
  }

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
    if (fifoSkipped.length > 0 || skippedRows.length > 0) {
      rows.push([]);
      rows.push(["WARNINGS"]);
      rows.push(["Row", "Reason"]);
      skippedRows.forEach(s => rows.push([s.row.toString(), s.reason]));
      fifoSkipped.forEach(f => rows.push([f.row.toString(), f.reason]));
    }
    
    // Add meta
    rows.push([]);
    rows.push(["SBP Rate Dataset", customSbpRates ? "Custom Uploaded JSON" : "Bundled Sample Set (Inadequate for real filing)"]);

    const csvContent = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BitNyxt_Audit_Ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGeneratePDF = () => {
    try {
      setIsExporting(true);
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      
      // Header
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("BitNyxt Krypto Ledger Report", pageWidth / 2, 20, { align: "center" });
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Pakistan Tax Compliance (Annex-F Style Draft)", pageWidth / 2, 26, { align: "center" });
      
      doc.setFontSize(8);
      doc.text(`Generated locally on: ${new Date().toISOString()}`, pageWidth / 2, 32, { align: "center" });
      
      doc.setFontSize(9);
      doc.setTextColor(100, 100, 100);
      const sbpStatus = customSbpRates ? `Dataset: Custom SBP Rates (${customSbpRates.length} rows)` : "Dataset: Bundled Sample Rates (NOT FOR SUBMISSION)";
      doc.text(`Estimated Tax Rate: ${taxRatePct}% | ${sbpStatus}`, pageWidth / 2, 37, { align: "center" });
      doc.setTextColor(0, 0, 0);

      // Group by Fiscal Year First
      const fyData: Record<string, {
        gain: Decimal,
        proceeds: Decimal,
        events: typeof events,
      }> = {};

      for (const ev of events) {
        if (!fyData[ev.fiscalYear]) {
          fyData[ev.fiscalYear] = { gain: new Decimal(0), proceeds: new Decimal(0), events: [] };
        }
        fyData[ev.fiscalYear].gain = fyData[ev.fiscalYear].gain.plus(ev.capitalGainPKR);
        fyData[ev.fiscalYear].proceeds = fyData[ev.fiscalYear].proceeds.plus(ev.proceedsPKR);
        fyData[ev.fiscalYear].events.push(ev);
      }

      let startY = 50;

      for (const fy of Object.keys(fyData).sort().reverse()) {
        const data = fyData[fy];

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(`Fiscal Year: ${fy}`, 14, startY);
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const netStr = data.gain.gte(0) ? `Net Gain: Rs. ${data.gain.toFixed(0)}` : `Net Loss: Rs. ${data.gain.toFixed(0)}`;
        doc.text(`Total Proceeds: Rs. ${data.proceeds.toFixed(0)} | ${netStr}`, 14, startY + 6);
        
        const tableData = data.events.map(ev => {
          return [
            ev.dateSold.toISOString().split('T')[0],
            ev.asset,
            new Decimal(ev.amountSold).toFixed(4),
            new Decimal(ev.proceedsPKR).toFixed(0),
            new Decimal(ev.costBasisPKR).toFixed(0),
            new Decimal(ev.capitalGainPKR).toFixed(0)
          ];
        });

        (doc as any).autoTable({
          startY: startY + 10,
          head: [['Date', 'Asset', 'Qty', 'Proceeds (PKR)', 'Cost Basis (PKR)', 'Gain/Loss (PKR)']],
          body: tableData,
          theme: 'striped',
          styles: { fontSize: 8, font: 'helvetica' },
          headStyles: { fillColor: [4, 120, 87] }, // emerald-700
          margin: { top: 10 },
        });

        startY = (doc as any).lastAutoTable.finalY + 15;
      }
      
      const watermarkText = "DRAFT - NOT FOR SUBMISSION";
      doc.setTextColor(230, 230, 230);   
      doc.setFontSize(50);
      doc.text(watermarkText, pageWidth / 2, doc.internal.pageSize.height / 2, {
        align: "center",
        angle: 45
      });
      doc.setTextColor(0, 0, 0);

      // Add a disclaimers and warnings page
      doc.addPage();
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("Warnings & Disclaimers", 14, 20);
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      let warnY = 30;
      doc.text("The following issues were encountered during log processing that may affect calculation accuracy:", 14, warnY);
      warnY += 8;

      if (!customSbpRates) {
         doc.setFont("helvetica", "bold");
         doc.setTextColor(200, 0, 0);
         doc.text("CRITICAL: SBP Sample Rates Used", 14, warnY);
         doc.setFont("helvetica", "normal");
         doc.setTextColor(0, 0, 0);
         warnY += 6;
         doc.text("- The included SBP rates are sample data. Full historical rates MUST be provided.", 14, warnY);
         warnY += 8;
      }

      if (skippedRows && skippedRows.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.text("CSV Parsing Warnings", 14, warnY);
        doc.setFont("helvetica", "normal");
        warnY += 6;
        for (const s of skippedRows.slice(0, 20)) {
          doc.text(`- Row ${s.row}: ${s.reason}`, 14, warnY);
          warnY += 5;
          if (warnY > doc.internal.pageSize.height - 20) { doc.addPage(); warnY = 20; }
        }
      }
      
      if (fifoSkipped && fifoSkipped.length > 0) {
        warnY += 4;
        doc.setFont("helvetica", "bold");
        doc.text("FIFO Calculation Warnings", 14, warnY);
        doc.setFont("helvetica", "normal");
        warnY += 6;
        for (const f of fifoSkipped.slice(0, 20)) {
          doc.text(`- Trade Error: ${f.reason}`, 14, warnY);
          warnY += 5;
          if (warnY > doc.internal.pageSize.height - 20) { doc.addPage(); warnY = 20; }
        }
      }
      
      doc.save("BitNyxt_Krypto_Ledger.pdf");
    } catch (err: any) {
      console.error(err);
      alert("Failed to generate PDF: " + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto w-full bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-4xl space-y-6 animate-fade-in relative">
        <div className="text-center mb-8">
          <h1 className="font-serif text-3xl font-bold text-slate-900 mb-2">Detailed Draft Report</h1>
          <p className="text-sm font-medium text-slate-500">Generate your Annex-F schedule draft and audit trail.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border-slate-200 shadow-sm bg-white overflow-hidden relative">
            <div className="h-1 bg-emerald-500 w-full absolute top-0 left-0"></div>
            <CardHeader className="pt-8 flex flex-col items-center">
              <div className="w-12 h-12 bg-emerald-50 rounded-lg border border-emerald-100 flex items-center justify-center mb-4 text-emerald-600">
                <FileText className="w-6 h-6" />
              </div>
              <CardTitle className="text-lg">Annex-F Style Draft PDF</CardTitle>
              <CardDescription className="text-center">Summarized view of capital gains. Watermarked draft for local use.</CardDescription>
            </CardHeader>
            <CardContent>
               <button 
                 onClick={handleGeneratePDF} 
                 disabled={isExporting}
                 className="w-full py-4 mt-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-sm font-bold transition-all shadow-sm shadow-emerald-500/20 disabled:opacity-50">
                 {isExporting ? 'Generating PDF...' : 'Download Draft PDF'}
               </button>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm bg-white overflow-hidden relative">
            <div className="h-1 bg-slate-300 w-full absolute top-0 left-0"></div>
            <CardHeader className="pt-8 flex flex-col items-center">
              <div className="w-12 h-12 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-center mb-4 text-slate-600">
                <Download className="w-6 h-6" />
              </div>
              <CardTitle className="text-lg">Detailed Audit CSV</CardTitle>
              <CardDescription className="text-center">Export complete log including matched FIFO lots and applied rates.</CardDescription>
            </CardHeader>
            <CardContent>
               <button 
                 onClick={exportAuditCSV} 
                 className="w-full py-4 mt-2 bg-white border-2 border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 rounded-lg text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2">
                 <Download className="w-4 h-4" /> Export CSV Line Items
               </button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 bg-amber-50 border border-amber-200 rounded-xl p-6 text-sm text-amber-800 shadow-sm mx-auto max-w-2xl">
           <h4 className="font-bold mb-2 flex items-center gap-2">
             <ShieldCheck className="w-5 h-5 text-amber-600" /> Important Disclaimers
           </h4>
           <ul className="list-disc pl-5 space-y-1.5 mt-2 text-amber-900/80">
             <li>This tool provides a <strong>draft</strong> calculation template based on typical Pakistan FBR Annex-F assumptions.</li>
             <li>It is <strong>not official tax advice</strong>. Consult a licensed tax practitioner.</li>
             <li>To guarantee accuracy, you must provide a full set of SBP historical exchange rates.</li>
             <li>All calculations were performed locally inside your web browser. Nothing was transmitted to an external server.</li>
           </ul>
        </div>
      </div>
    </div>
  );
}
