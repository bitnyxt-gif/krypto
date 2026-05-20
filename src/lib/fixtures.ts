// Sample fixtures for tests or sandbox

export const MOCK_GENERIC_CSV = `Date,Type,Asset,Currency,Amount,Price,Fee
2023-01-15T12:00:00Z,buy,BTC,USD,0.5,20000,10
2023-03-20T14:30:00Z,buy,BTC,USD,0.2,25000,5
2024-05-10T10:00:00Z,sell,BTC,USD,0.4,60000,15
`;

export const MOCK_BINANCE_CSV = `User_ID,UTC_Time,Account,Operation,Coin,Change,Disclaimer
12345,2023-01-15 12:00:00,Spot,Buy,BTC,0.5,
12345,2023-01-15 12:00:00,Spot,Fee,USDT,-10.0,
12345,2024-05-10 10:00:00,Spot,Sell,BTC,-0.4,
`;

// Note: Simple parsers in production will need to be resilient to varying Exchange export formats,
// as Binance and HTX are notorious for changing column headers.
