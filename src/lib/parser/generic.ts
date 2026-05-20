import Papa from "papaparse";
import { Trade, ExchangeType, TradeSchema, ParseResult } from "../tax/schema";

const COLUMN_ALIASES = {
  date: ['date', 'time', 'timestamp', 'created at', 'date(utc)'],
  asset: ['asset', 'pair', 'symbol', 'market', 'coin'],
  side: ['side', 'type', 'operation', 'direction'],
  amount: ['qty', 'quantity', 'amount', 'executed', 'filled volume'],
  price: ['price', 'avg price', 'deal price', 'usd value'],
  fee: ['fee', 'commission']
};

function findColumn(headers: string[], aliases: string[]): string | null {
  for (const h of headers) {
    if (aliases.includes(h.toLowerCase().trim())) return h;
  }
  return null;
}

export function parseGenericCSV(csvText: string, mapping?: Record<string, string>): ParseResult {
  const result = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  const rows = result.data as any[];
  const headers = result.meta.fields || [];

  const trades: Trade[] = [];
  const skipped: ParseResult["skipped"] = [];

  let dateCol = mapping?.date;
  let assetCol = mapping?.asset;
  let sideCol = mapping?.side;
  let amountCol = mapping?.amount;
  let priceCol = mapping?.price;
  let feeCol = mapping?.fee;

  // Heuristics if no mapping provided
  if (!mapping) {
    dateCol = findColumn(headers, COLUMN_ALIASES.date) || undefined;
    assetCol = findColumn(headers, COLUMN_ALIASES.asset) || undefined;
    sideCol = findColumn(headers, COLUMN_ALIASES.side) || undefined;
    amountCol = findColumn(headers, COLUMN_ALIASES.amount) || undefined;
    priceCol = findColumn(headers, COLUMN_ALIASES.price) || undefined;
    feeCol = findColumn(headers, COLUMN_ALIASES.fee) || undefined;
  }

  if (!dateCol || !assetCol || !sideCol || !amountCol || !priceCol) {
    throw new Error(`MISSING_MAPPING:${JSON.stringify(headers)}`);
  }

  rows.forEach((row, i) => {
    try {
      const typeStr = String(row[sideCol!] || "").toLowerCase().trim();
      const isBuy = typeStr === "buy" || typeStr === "bid";
      const isSell = typeStr === "sell" || typeStr === "ask";
      
      if (!isBuy && !isSell) {
         throw new Error(`Unsupported type: ${typeStr}`);
      }

      // Cleanup Pair if they combined like BTCUSDT
      let asset = String(row[assetCol!] || "UNKNOWN").toUpperCase();
      if (asset.endsWith('USDT') && asset.length > 4) asset = asset.replace('USDT', '');
      if (asset.endsWith('USD') && asset.length > 3) asset = asset.replace('USD', '');

      const unvalidated = {
        id: `generic-${i}`,
        exchange: "generic" as ExchangeType,
        timestamp: new Date(row[dateCol!]),
        type: (isBuy ? "buy" : "sell") as "buy" | "sell",
        asset,
        currency: "USD",
        amount: String(row[amountCol!] || "0").replace(/,/g, ''),
        price: String(row[priceCol!] || "0").replace(/,/g, ''),
        fee: feeCol ? String(row[feeCol] || "0").replace(/,/g, '') : "0",
        feeCurrency: "USD",
        raw: row
      };

      if (Number.isNaN(unvalidated.timestamp.getTime())) {
        throw new Error("Invalid timestamp");
      }
      if (parseFloat(unvalidated.amount) <= 0) {
         throw new Error("Amount must be positive");
      }
      const trade = TradeSchema.parse(unvalidated);
      trades.push(trade);
    } catch (err: any) {
      skipped.push({
        row: i + 1,
        reason: err.message || "Validation failed",
        raw: row
      });
    }
  });

  return { trades, skipped, mappingUsed: !!mapping };
}
