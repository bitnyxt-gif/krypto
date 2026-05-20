import { describe, it, expect } from 'vitest';
import { calculateFIFO } from '../tax/fifo';
import { Trade } from '../tax/schema';

describe('FIFO Calculation', () => {
  it('handles basic buy and sell', () => {
    const trades: Trade[] = [
      {
        id: '1',
        exchange: 'generic',
        timestamp: new Date('2023-01-15T00:00:00Z'), // Rate: 226.4
        type: 'buy',
        asset: 'BTC',
        currency: 'USD',
        amount: '1.0',
        price: '20000',
        fee: '0',
        feeCurrency: 'USD'
      },
      {
        id: '2',
        exchange: 'generic',
        timestamp: new Date('2024-02-10T00:00:00Z'), // Rate: 281.8
        type: 'sell',
        asset: 'BTC',
        currency: 'USD',
        amount: '0.5',
        price: '40000',
        fee: '0',
        feeCurrency: 'USD'
      }
    ];

    const result = calculateFIFO(trades);
    
    expect(result.events.length).toBe(1);
    expect(result.fifoSkipped.length).toBe(0);
    
    const ev = result.events[0];
    expect(ev.amountSold).toBe('0.5');
    // Proceeds USD: 0.5 * 40000 = 20000
    expect(ev.proceedsUSD).toBe('20000');
    // Proceeds PKR: 20000 * 281.8 = 5636000
    expect(ev.proceedsPKR).toBe('5636000');
    // Cost basis USD: 0.5 * 20000 = 10000
    // Cost basis PKR: 10000 * 226.4 = 2264000
    expect(ev.costBasisPKR).toBe('2264000');
    expect(ev.costBasisUSD).toBe('10000');
    // Gain PKR: 5636000 - 2264000 = 3372000
    expect(ev.capitalGainPKR).toBe('3372000');
    expect(ev.matchedLots.length).toBe(1);
  });

  it('skips events with missing rate', () => {
    const trades: Trade[] = [
      {
        id: '1',
        exchange: 'generic',
        timestamp: new Date('2019-01-15T00:00:00Z'), // No prior rate
        type: 'buy',
        asset: 'BTC',
        currency: 'USD',
        amount: '1.0',
        price: '3000',
        fee: '0',
        feeCurrency: 'USD'
      }
    ];

    const result = calculateFIFO(trades);
    
    expect(result.events.length).toBe(0);
    expect(result.fifoSkipped.length).toBe(1);
    expect(result.fifoSkipped[0].reason).toContain('No prior SBP rate found');
  });

  it('handles oversells gracefully with warnings', () => {
    const trades: Trade[] = [
      {
        id: '1',
        exchange: 'generic',
        timestamp: new Date('2023-01-15T00:00:00Z'),
        type: 'buy',
        asset: 'BTC',
        currency: 'USD',
        amount: '1.0',
        price: '20000',
        fee: '0',
        feeCurrency: 'USD'
      },
      {
        id: '2',
        exchange: 'generic',
        timestamp: new Date('2024-02-10T00:00:00Z'),
        type: 'sell',
        asset: 'BTC',
        currency: 'USD',
        amount: '1.5',
        price: '40000',
        fee: '0',
        feeCurrency: 'USD'
      }
    ];

    const result = calculateFIFO(trades);
    
    expect(result.events.length).toBe(1);
    expect(result.fifoSkipped.length).toBe(1);
    
    const ev = result.events[0];
    expect(ev.matchedLots.length).toBe(1);
    expect(ev.matchedLots[0].amount).toBe('1'); // Only matched 1.0!

    expect(result.fifoSkipped[0].reason).toContain('Oversell Warning');
  });
});
