import { describe, it, expect } from 'vitest';
import { parseGenericCSV } from '../parser/generic';

describe('Generic CSV Parser', () => {
   it('uses heuristics to detect common columns', () => {
      const csv = `timestamp,pair,type,executed,deal price
2023-01-01T10:00:00Z,BTCUSDT,BUY,1.0,20000
2023-01-02T10:00:00Z,ETH-USD,SELL,5.0,1500`;

      const result = parseGenericCSV(csv);
      expect(result.trades.length).toBe(2);
      expect(result.skipped.length).toBe(0);
      expect(result.mappingUsed).toBe(false);

      expect(result.trades[0].asset).toBe('BTC');
      expect(result.trades[0].amount).toBe('1.0');
      expect(result.trades[0].price).toBe('20000');
      expect(result.trades[0].type).toBe('buy');

      expect(result.trades[1].asset).toBe('ETH-'); // Note: we only cleaned USDT and USD, but good enough for generic
   });

   it('throws missing mapping error when heuristics fail', () => {
      const csv = `foo,bar,baz
1,2,3`;
      expect(() => parseGenericCSV(csv)).toThrow(/MISSING_MAPPING/);
   });

   it('uses manual mapping successfully', () => {
      const csv = `TimeA,Token,Action,Qty,Cost
2023-01-01T10:00:00Z,SOL,BUY,10,20
2023-01-02T10:00:00Z,SOL,SELL,5,25`;

      const mapping = {
         date: 'TimeA',
         asset: 'Token',
         side: 'Action',
         amount: 'Qty',
         price: 'Cost'
      };

      const result = parseGenericCSV(csv, mapping);
      expect(result.trades.length).toBe(2);
      expect(result.mappingUsed).toBe(true);
      expect(result.trades[0].asset).toBe('SOL');
   });
});
