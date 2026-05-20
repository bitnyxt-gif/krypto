import Papa from "papaparse";
import { Trade, ExchangeType, TradeSchema, ParseResult } from "../tax/schema";

export function parseHTXCSV(csvText: string): ParseResult {
  const result = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  const rows = result.data as any[];

  const trades: Trade[] = [];
  const skipped: ParseResult["skipped"] = [];

  rows.forEach((row, i) => {
    try {
      const direction = String(row.Direction || "").toLowerCase();
      const isBuy = direction === "buy";
      
      let asset = "UNKNOWN";
      let currency = "USDT";
      if (row.Pair && typeof row.Pair === 'string' && row.Pair.includes("/")) {
        const parts = row.Pair.split("/");
        asset = parts[0];
        currency = parts[1];
      } else if (row.Pair && typeof row.Pair === 'string') {
        asset = row.Pair.substring(0, 3).toUpperCase();
        currency = row.Pair.substring(3).toUpperCase();
      }
      
      const unvalidated = {
        id: `htx-${i}`,
        exchange: "htx" as ExchangeType,
        timestamp: new Date(row.Time),
        type: (isBuy ? "buy" : "sell") as "buy" | "sell",
        asset: String(asset),
        currency: String(currency),
        amount: String(row["Filled Volume"] || "0"),
        price: String(row["Deal Price"] || "0"),
        fee: String(row.Fee || "0"),
        feeCurrency: "USDT",
        raw: row
      };

      if (unvalidated.amount === "0" || Number.isNaN(unvalidated.timestamp.getTime())) {
        throw new Error("Invalid timestamp or zero amount");
      }
      if (direction !== "buy" && direction !== "sell") {
        throw new Error(`Unsupported direction: ${direction}`);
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

  return { trades, skipped };
}
