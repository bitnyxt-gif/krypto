import { parseBinanceCSV } from "./binance";
import { parseHTXCSV } from "./htx";
import { parseGenericCSV } from "./generic";
import { ExchangeType, ParseResult } from "../tax/schema";

export function parseCsvTrades(csvText: string, exchange: ExchangeType, mapping?: Record<string, string>): ParseResult {
  switch (exchange) {
    case "binance":
      return parseBinanceCSV(csvText);
    case "htx":
      return parseHTXCSV(csvText);
    case "generic":
      return parseGenericCSV(csvText, mapping);
    default:
      throw new Error("Unsupported exchange format");
  }
}
