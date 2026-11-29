import type {
  AssetEvolution,
  LiveQuote,
  Portfolio,
  PortfolioOverview,
  RangeOption,
  SymbolSuggestion,
  Transaction,
  TransactionType,
  User,
} from './types';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Eroare HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: User }>('/api/auth/me'),
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  // Portfolios
  listPortfolios: () => request<{ portfolios: Portfolio[] }>('/api/portfolios'),
  createPortfolio: (payload: {
    name: string;
    currency: string;
    description: string;
    is_demo?: boolean;
    initial_cash?: number;
  }) =>
    request<{ portfolio: Portfolio }>('/api/portfolios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePortfolio: (
    id: number,
    payload: {
      name: string;
      currency: string;
      description: string;
      is_demo?: boolean;
      initial_cash?: number;
    }
  ) =>
    request<{ portfolio: Portfolio }>(`/api/portfolios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  manageDemoCash: (
    id: number,
    payload: { action: 'deposit' | 'set' | 'reset'; amount?: number }
  ) =>
    request<{ portfolio: Portfolio }>(`/api/portfolios/${id}/demo-cash`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePortfolio: (id: number) =>
    request<{ ok: boolean }>(`/api/portfolios/${id}`, {
      method: 'DELETE',
    }),

  // Overview & Evolution
  getOverview: (portfolioId: number, range: RangeOption) =>
    request<PortfolioOverview>(`/api/portfolios/${portfolioId}/overview?range=${range}`),
  getAssetEvolution: (portfolioId: number, symbol: string, range: RangeOption) =>
    request<AssetEvolution>(
      `/api/portfolios/${portfolioId}/asset/${encodeURIComponent(symbol)}?range=${range}`
    ),

  // Transactions
  createTransaction: (
    portfolioId: number,
    payload: {
      symbol: string;
      asset_name: string;
      type: TransactionType;
      quantity: number;
      price: number;
      fee: number;
      trade_date: string;
      notes: string;
    }
  ) =>
    request<{ transaction: Transaction }>(`/api/portfolios/${portfolioId}/transactions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTransaction: (
    portfolioId: number,
    txId: number,
    payload: {
      symbol: string;
      asset_name: string;
      type: TransactionType;
      quantity: number;
      price: number;
      fee: number;
      trade_date: string;
      notes: string;
    }
  ) =>
    request<{ transaction: Transaction }>(
      `/api/portfolios/${portfolioId}/transactions/${txId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  deleteTransaction: (portfolioId: number, txId: number) =>
    request<{ ok: boolean }>(`/api/portfolios/${portfolioId}/transactions/${txId}`, {
      method: 'DELETE',
    }),

  // Market & Demo
  getLiveQuote: (symbol: string) =>
    request<LiveQuote>(`/api/market/quote/${encodeURIComponent(symbol)}`),
  syncPrices: (portfolioId: number) =>
    request<{ synced: Array<{ symbol: string; ok: boolean; count: number; error?: string }> }>(
      `/api/portfolios/${portfolioId}/sync-prices`,
      { method: 'POST' }
    ),
  setManualPrice: (payload: { symbol: string; price: number; date?: string }) =>
    request<{ price: { symbol: string; price_date: string; close_price: number } }>(
      '/api/prices/manual',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  searchSymbols: (q = '') =>
    request<{ symbols: SymbolSuggestion[] }>(
      `/api/market/symbols?q=${encodeURIComponent(q)}`
    ),
  seedDemo: (portfolioId: number, replace = false) =>
    request<{ inserted: number; skipped: boolean }>(
      `/api/portfolios/${portfolioId}/seed-demo`,
      {
        method: 'POST',
        body: JSON.stringify({ replace }),
      }
    ),
};
