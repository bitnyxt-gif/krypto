import Decimal from "decimal.js";
import { Trade, TaxLot, TaxableEvent, SkippedRow } from "./schema";
import { getSbpRateForDate, getFiscalYear, MissingSbpRateError } from "./pkrRates";

export interface FifoResult {
  events: TaxableEvent[];
  fifoSkipped: SkippedRow[];
}

// Assumes trades are sorted chronologically
export function calculateFIFO(trades: Trade[], customRates: { rate: number; source: string; date: string }[] | null = null): FifoResult {
  const lotsByAsset: Record<string, TaxLot[]> = {};
  const events: TaxableEvent[] = [];
  const fifoSkipped: SkippedRow[] = [];

  // Important: trades should already be sorted chronologically prior to calling.

  for (let tIndex = 0; tIndex < trades.length; tIndex++) {
    const trade = trades[tIndex];

    try {
      if (!lotsByAsset[trade.asset]) {
        lotsByAsset[trade.asset] = [];
      }

      const rateVal = getSbpRateForDate(trade.timestamp, customRates);
      const sbpRate = new Decimal(rateVal.rate);
      const amount = new Decimal(trade.amount);
      const priceUSD = new Decimal(trade.price);
      const feeUSD = new Decimal(trade.fee || 0);

      if (trade.type === "buy") {
        const totalUsdCost = amount.mul(priceUSD).plus(feeUSD);
        const totalPkrCost = totalUsdCost.mul(sbpRate);

        lotsByAsset[trade.asset].push({
          id: trade.id,
          asset: trade.asset,
          dateAcquired: trade.timestamp,
          amountOrig: amount.toString(),
          amountRemaining: amount.toString(),
          costBasisPKR: totalPkrCost.toString(),
          costBasisUSD: totalUsdCost.toString(),
          buySbpDate: rateVal.date, // Custom extended field via any or specific typing if we modify TaxLot
        } as TaxLot & {buySbpDate: string});
      } else if (trade.type === "sell") {
        let amountToSell = new Decimal(trade.amount);
        
        let proceedsUSD = amountToSell.mul(priceUSD);
        // Assuming fee is deducted from proceeds
        proceedsUSD = proceedsUSD.minus(feeUSD);
        if (proceedsUSD.lt(0)) proceedsUSD = new Decimal(0);
        
        const proceedsPKR = proceedsUSD.mul(sbpRate);

        let totalCostBasisPKRForThisSale = new Decimal(0);
        let totalCostBasisUSDForThisSale = new Decimal(0);
        const matchedLots = [];

        // FIFO queue
        const lots = lotsByAsset[trade.asset];
        let lotsRemoved = 0;

        for (let i = 0; i < lots.length && amountToSell.gt(0); i++) {
          const lot = lots[i];
          const lotRem = new Decimal(lot.amountRemaining);
          const lotCostPkr = new Decimal(lot.costBasisPKR);
          const lotCostUsd = new Decimal(lot.costBasisUSD);
          const lotOrig = new Decimal(lot.amountOrig);
          const buySbpDate = (lot as any).buySbpDate || "Unknown";

          if (lotRem.gte(amountToSell)) {
            // consume partial lot
            const consumedRatio = amountToSell.div(lotOrig);
            const allocatedCostPkr = lotCostPkr.mul(consumedRatio);
            const allocatedCostUsd = lotCostUsd.mul(consumedRatio);
            
            totalCostBasisPKRForThisSale = totalCostBasisPKRForThisSale.plus(allocatedCostPkr);
            totalCostBasisUSDForThisSale = totalCostBasisUSDForThisSale.plus(allocatedCostUsd);
            lot.amountRemaining = lotRem.minus(amountToSell).toString();
            
            matchedLots.push({
              lotId: lot.id,
              amount: amountToSell.toString(),
              costBasisPKR: allocatedCostPkr.toString(),
              costBasisUSD: allocatedCostUsd.toString(),
              dateAcquired: lot.dateAcquired,
              buySbpDate: buySbpDate
            });

            amountToSell = new Decimal(0);
          } else {
            // consume full remaining lot
            const consumedRatio = lotRem.div(lotOrig);
            const allocatedCostPkr = lotCostPkr.mul(consumedRatio);
            const allocatedCostUsd = lotCostUsd.mul(consumedRatio);

            totalCostBasisPKRForThisSale = totalCostBasisPKRForThisSale.plus(allocatedCostPkr);
            totalCostBasisUSDForThisSale = totalCostBasisUSDForThisSale.plus(allocatedCostUsd);
            lot.amountRemaining = "0";
            lotsRemoved++;

            matchedLots.push({
              lotId: lot.id,
              amount: lotRem.toString(),
              costBasisPKR: allocatedCostPkr.toString(),
              costBasisUSD: allocatedCostUsd.toString(),
              dateAcquired: lot.dateAcquired,
              buySbpDate: buySbpDate
            });

            amountToSell = amountToSell.minus(lotRem);
          }
        }

        lotsByAsset[trade.asset] = lots.slice(lotsRemoved);

        // If amountToSell is still > 0, they oversold what they had.
        if (amountToSell.gt(0)) {
           fifoSkipped.push({
             row: tIndex + 1,
             reason: `Oversell Warning: Sold ${trade.amount} ${trade.asset} but only had ${new Decimal(trade.amount).minus(amountToSell).toString()} available in matched lots. Unmatched quantity: ${amountToSell.toString()} ${trade.asset}`,
             raw: trade.raw
           });
        }

        const capitalGainPKR = proceedsPKR.minus(totalCostBasisPKRForThisSale);

        events.push({
          id: `event-${trade.id}`,
          asset: trade.asset,
          dateSold: trade.timestamp,
          amountSold: trade.amount, // Record original sell amount
          proceedsUSD: proceedsUSD.toString(),
          proceedsPKR: proceedsPKR.toString(),
          costBasisPKR: totalCostBasisPKRForThisSale.toString(),
          costBasisUSD: totalCostBasisUSDForThisSale.toString(),
          feeUSD: feeUSD.toString(),
          capitalGainPKR: capitalGainPKR.toString(),
          fiscalYear: getFiscalYear(trade.timestamp),
          sbpRate: sbpRate.toString(),
          sellSbpDate: rateVal.date,
          sellSbpSource: rateVal.source,
          matchedLots
        });
      }
    } catch (err: any) {
      fifoSkipped.push({
        row: tIndex + 1, // pseudo-row index
        reason: err instanceof MissingSbpRateError ? err.message : (err.message || "FIFO processing error"),
        raw: trade.raw
      });
    }
  }

  return { events, fifoSkipped };
}
