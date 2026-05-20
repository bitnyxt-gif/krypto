import { z } from "zod";

export const ExchangeEnum = z.enum(["binance", "htx", "generic"]);
export type ExchangeType = z.infer<typeof ExchangeEnum>;

// Represents a unified, normalized trade
export const TradeSchema = z.object({
  id: z.string(),
  exchange: ExchangeEnum,
  timestamp: z.date(), // UTC
  type: z.enum(["buy", "sell"]),
  asset: z.string().min(1),   // e.g. BTC
  currency: z.string().min(1), // e.g. USDT, USD
  amount: z.string().min(1),  // Stored as string to pass to Decimal
  price: z.string().min(1),   // Local price in currency
  fee: z.string(),
  feeCurrency: z.string(),
  raw: z.any().optional(), // Store raw row for debug
});

export type Trade = z.infer<typeof TradeSchema>;

export interface SkippedRow {
  row: number;
  reason: string;
  raw: any;
}

export interface ParseResult {
  trades: Trade[];
  skipped: SkippedRow[];
  mappingUsed?: boolean;
}

// Represents a tax lot
export interface TaxLot {
  id: string;
  asset: string;
  dateAcquired: Date;
  amountOrig: string;
  amountRemaining: string; // Used for FIFO
  costBasisPKR: string;
  costBasisUSD: string;
}

// Represents a taxable event (sale)
export interface TaxableEvent {
  id: string;
  asset: string;
  dateSold: Date;
  amountSold: string;
  proceedsUSD: string;
  proceedsPKR: string;
  costBasisPKR: string;
  costBasisUSD: string;
  feeUSD: string;
  capitalGainPKR: string;
  fiscalYear: string;
  sbpRate: string;
  sellSbpDate: string;
  sellSbpSource: string;
  matchedLots: {
    lotId: string;
    amount: string;
    costBasisPKR: string;
    costBasisUSD: string;
    dateAcquired: Date;
    buySbpDate: string;
  }[];
}
