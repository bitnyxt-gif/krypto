import sbpRatesJson from "../../data/sbp-rates.sample.json";

// In a real app, this would fetch from a database or a much larger JSON.
const mockSbpRates: Record<string, { rate: number; source: string }> = {};
for (const row of sbpRatesJson) {
  mockSbpRates[row.date] = { rate: row.usdPkrRate, source: row.source };
}

export class MissingSbpRateError extends Error {
  constructor(date: Date) {
    super(`No prior SBP rate found for date: ${date.toISOString().split("T")[0]}`);
    this.name = "MissingSbpRateError";
  }
}

export interface SbpRateResult {
  rate: number;
  date: string;
  source: string;
}

export function getSbpRateForDate(date: Date, customRates: { rate: number; source: string; date: string }[] | null = null): SbpRateResult {
  const targetTime = date.getTime();
  
  if (customRates && customRates.length > 0) {
    let bestRate: SbpRateResult | null = null;
    
    // Assuming customRates is sorted ascending by date
    for (const row of customRates) {
      const rowTime = new Date(row.date).getTime();
      if (rowTime <= targetTime) {
        bestRate = row;
      } else {
        break; // stop when we pass the target time
      }
    }
    
    if (bestRate) return bestRate;
    throw new MissingSbpRateError(date);
  }

  // Fallback to sample rates
  const sortedDates = Object.keys(mockSbpRates)
    .map(d => new Date(d))
    .sort((a, b) => a.getTime() - b.getTime());

  let bestRate: SbpRateResult | null = null;
  let hasCheckedOne = false;

  for (const dateObj of sortedDates) {
    if (dateObj.getTime() <= targetTime) {
      const dateStr = dateObj.toISOString().split("T")[0];
      const found = mockSbpRates[dateStr];
      if (found) {
        bestRate = { rate: found.rate, source: found.source, date: dateStr };
      }
      hasCheckedOne = true;
    } else {
      break;
    }
  }

  if (bestRate === null) {
    throw new MissingSbpRateError(date);
  }

  return bestRate;
}

export function getFiscalYear(date: Date): string {
  // Pakistan Fiscal Year: July 1 to June 30
  // e.g., July 1 2023 to June 30 2024 is FY2024
  const month = date.getUTCMonth(); // 0-indexed (0 = Jan, 6 = Jul)
  const year = date.getUTCFullYear();
  
  if (month >= 6) {
    return `FY${year + 1}`;
  }
  return `FY${year}`;
}
