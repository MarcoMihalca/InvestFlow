export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface Portfolio {
  id: number;
  user_id: number;
  name: string;
  currency: 'USD' | 'EUR' | 'RON' | 'GBP';
  description: string;
  is_demo: boolean;
  initial_cash: number;
  created_at: string;
  updated_at: string;
  transactions_count?: number;
}

export type TransactionType = 'BUY' | 'SELL';
export type RangeOption = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export interface Transaction {
  id: number;
  portfolio_id: number;
  symbol: string;
  asset_name: string;
  type: TransactionType;
  quantity: number;
  price: number;
  fee: number;
  trade_date: string;
  notes: string;
  created_at: string;
}

export interface PortfolioSummary {
  isDemo: boolean;
  initialCash: number;
  cashBalance: number;
  totalEquity: number;
  equityPnl: number;
  equityReturnPct: number;
  totalValue: number;
  totalInvested: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalPnl: number;
  returnPct: number;
  totalFees: number;
  holdingsCount: number;
  transactionsCount: number;
  buyCount: number;
  sellCount: number;
}

export interface Holding {
  symbol: string;
  assetName: string;
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  priceSource: 'live' | 'manual' | 'estimated';
  costBasis: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  realizedPnl: number;
  totalPnl: number;
  allocationPct: number;
  buyCount: number;
  sellCount: number;
  isOpen: boolean;
}

export interface AllocationItem {
  symbol: string;
  assetName: string;
  value: number;
  percentage: number;
}

export interface EvolutionPoint {
  date: string;
  totalValue: number;
  totalInvested: number;
  cashBalance: number;
  totalEquity: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalPnl: number;
  returnPct: number;
}

export interface TradeMarker {
  id: number;
  date: string;
  type: TransactionType;
  symbol: string;
  assetName: string;
  quantity: number;
  price: number;
  fee: number;
  totalAmount: number;
  portfolioValueAtDate?: number;
  portfolioEquityAtDate?: number;
  notes: string;
}

export interface PortfolioOverview {
  portfolio: Portfolio;
  range: RangeOption;
  summary: PortfolioSummary;
  holdings: Holding[];
  allocation: AllocationItem[];
  evolution: EvolutionPoint[];
  markers: TradeMarker[];
  transactions: Transaction[];
}

export interface AssetSeriesPoint {
  date: string;
  price: number;
  avgCost: number | null;
  quantityHeld: number;
  positionValue: number;
}

export interface AssetEvolution {
  symbol: string;
  assetName: string;
  priceSource: 'live' | 'manual' | 'estimated';
  range: RangeOption;
  metrics: {
    currentPrice: number;
    quantityHeld: number;
    avgBuyPrice: number;
    costBasis: number;
    marketValue: number;
    unrealizedPnl: number;
    unrealizedPnlPct: number;
    realizedPnl: number;
  };
  series: AssetSeriesPoint[];
  markers: TradeMarker[];
}

export interface SymbolSuggestion {
  symbol: string;
  name: string;
  category: string;
  fallbackPrice: number;
}

export interface LiveQuote {
  symbol: string;
  price: number;
  currency: string | null;
  exchange: string | null;
  name: string;
  source: 'live' | 'fallback';
}
