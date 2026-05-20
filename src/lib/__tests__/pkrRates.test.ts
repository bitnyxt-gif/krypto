import { describe, it, expect } from 'vitest';
import { getFiscalYear, getSbpRateForDate, MissingSbpRateError } from '../tax/pkrRates';

describe('SBP Rates and Fiscal Year', () => {
  it('identifies fiscal years correctly', () => {
    // FY bounds: July 1 to June 30
    expect(getFiscalYear(new Date('2023-01-15T00:00:00Z'))).toBe('FY2023');
    expect(getFiscalYear(new Date('2023-06-30T23:59:59Z'))).toBe('FY2023');
    expect(getFiscalYear(new Date('2023-07-01T00:00:00Z'))).toBe('FY2024');
    expect(getFiscalYear(new Date('2024-01-01T00:00:00Z'))).toBe('FY2024');
  });

  it('gets correct SBP fallback rates', () => {
    const rate1 = getSbpRateForDate(new Date('2021-01-01T00:00:00Z'));
    expect(rate1.rate).toBe(159.8);
    expect(rate1.date).toBe('2021-01-01');

    // Nearest prior
    const rate2 = getSbpRateForDate(new Date('2022-04-01T00:00:00Z'));
    expect(rate2.rate).toBe(176.5);
    expect(rate2.date).toBe('2022-01-03');
  });

  it('gets nearest custom rate when provided', () => {
     const customRates = [
       { date: '2023-01-01', rate: 220, source: 'user' },
       { date: '2023-02-01', rate: 250, source: 'user' }
     ]; // assumed sorted
     
     const r1 = getSbpRateForDate(new Date('2023-01-15T00:00:00Z'), customRates);
     expect(r1.rate).toBe(220);

     const r2 = getSbpRateForDate(new Date('2023-02-15T00:00:00Z'), customRates);
     expect(r2.rate).toBe(250);

     expect(() => getSbpRateForDate(new Date('2022-01-01T00:00:00Z'), customRates)).toThrow(MissingSbpRateError);
  });

  it('throws error if no prior rate exists', () => {
    expect(() => getSbpRateForDate(new Date('2019-01-01T00:00:00Z'))).toThrow(MissingSbpRateError);
  });
});
