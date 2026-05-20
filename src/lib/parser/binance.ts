import Papa from "papaparse";
import { Trade, ExchangeType, TradeSchema, ParseResult } from "../tax/schema";

export function parseBinanceCSV(csvText: string): ParseResult {
  const result = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  const rows = result.data as any[];

  const trades: Trade[] = [];
  const skipped: ParseResult["skipped"] = [];

  rows.forEach((row, i) => {
    try {
      const isBuy = row.Type?.toLowerCase() === "buy";
      
      let asset = "UNKNOWN";
      let currency = "USDT";
      if (row.Market && typeof row.Market === 'string' && row.Market.endsWith("USDT")) {
        asset = row.Market.replace("USDT", "");
      } else if (row.Coin) {
        asset = row.Coin;
      }
      
      const unvalidated = {
        id: `binance-${i}`,
        exchange: "binance" as ExchangeType,
        timestamp: new Date(row["Date(UTC)"] || row["UTC_Time"] || row.Date),
        type: (isBuy ? "buy" : "sell") as "buy" | "sell",
        asset: String(asset),
        currency: String(currency),
        amount: String(row.Amount || row.Change || "0").replace("-", ""),
        price: String(row.Price || "0"),
        fee: String(row.Fee || "0").replace("-", ""),
        feeCurrency: String(row["Fee Coin"] || currency),
        raw: row
      };

      if (unvalidated.amount === "0" || Number.isNaN(unvalidated.timestamp.getTime())) {
        if (row.Operation === "Fee" || row.Type === "Transfer") {
          skipped.push({ row: i + 1, reason: `Ignored non-trade operation: ${row.Operation || row.Type}`, raw: row });
          return;
        }
        throw new Error("Invalid timestamp or zero amount");
      }

      if (!isBuy && row.Type?.toLowerCase() !== "sell" && row.Operation?.toLowerCase() !== "sell" && row.Operation?.toLowerCase() !== "buy") {
         throw new Error(`Unsupported type: ${row.Type || row.Operation}`);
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
