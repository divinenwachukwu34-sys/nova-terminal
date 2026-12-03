import type {
  CandleResponse,
  EconomicEvent,
  MarketOverview,
  NewsArticle,
  PaperSnapshot,
  ScreenerRow,
  Ticker,
  User,
  UserPreferences,
  Watchlist,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function token(): string | null {
  return localStorage.getItem('nova.token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  const authToken = token();
  if (authToken) headers.set('authorization', `Bearer ${authToken}`);
  headers.set('accept', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError('NOVA API is unreachable. Is the backend running?', 0);
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let payload: any = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload?.details?.[0]?.message ||
      (Array.isArray(payload?.details) ? payload.details[0]?.message : undefined);
    throw new ApiError(
      payload?.error || detail || `Request failed (${response.status})`,
      response.status,
      payload?.details,
    );
  }
  return payload as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (name: string, email: string, password: string) =>
      request<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      }),
    me: () => request<{ user: User }>('/api/auth/me'),
    update: (patch: { name?: string; preferences?: UserPreferences }) =>
      request<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    forgot: (email: string) =>
      request<{ message: string; devResetToken?: string; resetUrl?: string }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      ),
    reset: (resetToken: string, password: string) =>
      request<{ ok: boolean }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password }),
      }),
    changePassword: (currentPassword: string, newPassword: string) =>
      request<{ ok: boolean }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
  },

  markets: {
    tickers: (category?: string) =>
      request<{ tickers: Ticker[]; updatedAt: number }>(
        `/api/markets/tickers${category ? `?category=${category}` : ''}`,
      ),
    candles: (symbol: string, interval: string, limit = 500) =>
      request<CandleResponse>(
        `/api/markets/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}`,
      ),
    overview: () => request<MarketOverview>('/api/markets/overview'),
    search: (q: string) =>
      request<{ results: Array<{ symbol: string; name: string; category: string }> }>(
        `/api/markets/search?q=${encodeURIComponent(q)}`,
      ),
    sparklines: (symbols: string[]) =>
      request<{ sparklines: Record<string, { source: string; closes: number[] }> }>(
        `/api/markets/sparklines?symbols=${encodeURIComponent(symbols.join(','))}`,
      ),
    screener: (category?: string) =>
      request<{ rows: ScreenerRow[]; cached: boolean; updatedAt: number }>(
        `/api/markets/screener${category ? `?category=${category}` : ''}`,
      ),
    news: (category?: string) =>
      request<{
        articles: NewsArticle[];
        available: boolean;
        updatedAt: number;
        error?: string;
      }>(`/api/markets/news${category && category !== 'all' ? `?category=${category}` : ''}`),
    calendar: () =>
      request<{ events: EconomicEvent[]; available: boolean; updatedAt: number; error?: string }>(
        '/api/markets/calendar',
      ),
    status: () =>
      request<{ ok: boolean; live: number; simulated: number; instruments: number }>(
        '/api/markets/status',
      ),
  },

  watchlists: {
    list: () => request<{ watchlists: Watchlist[] }>('/api/watchlists'),
    create: (name: string, symbols: string[] = []) =>
      request<{ watchlist: Watchlist }>('/api/watchlists', {
        method: 'POST',
        body: JSON.stringify({ name, symbols }),
      }),
    update: (id: string, patch: { name?: string; symbols?: string[] }) =>
      request<{ watchlist: Watchlist }>(`/api/watchlists/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/watchlists/${id}`, { method: 'DELETE' }),
  },

  paper: {
    get: () => request<PaperSnapshot>('/api/paper'),
    sync: () => request<PaperSnapshot>('/api/paper/sync', { method: 'POST' }),
    place: (input: {
      symbol: string;
      side: 'buy' | 'sell';
      type: 'market' | 'limit';
      quantity: number;
      limitPrice?: number;
      stopLoss?: number;
      takeProfit?: number;
    }) =>
      request<{ order?: unknown; position?: unknown; snapshot: PaperSnapshot }>('/api/paper/orders', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    cancel: (id: string) =>
      request<PaperSnapshot>(`/api/paper/orders/${id}`, { method: 'DELETE' }),
    close: (id: string) =>
      request<PaperSnapshot>(`/api/paper/positions/${id}/close`, { method: 'POST' }),
    update: (id: string, patch: { stopLoss?: number | null; takeProfit?: number | null }) =>
      request<PaperSnapshot>(`/api/paper/positions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    reset: () => request<PaperSnapshot>('/api/paper/reset', { method: 'POST' }),
  },
};

/** Direct Binance fallback for candles if the NOVA API cannot be reached (crypto only). */
export async function fetchBinanceCandlesDirect(
  symbol: string,
  interval: string,
  limit = 500,
): Promise<CandleResponse> {
  const binanceSymbol = symbol.replace('/', '');
  const res = await fetch(
    `https://data-api.binance.vision/api/v3/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${limit}`,
  );
  if (!res.ok) throw new ApiError('Fallback market data unavailable', res.status);
  const rows = (await res.json()) as Array<Array<string | number>>;
  return {
    symbol,
    interval,
    source: 'delayed',
    updatedAt: Date.now(),
    candles: rows.map((row) => ({
      time: Math.floor(Number(row[0]) / 1000),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    })),
  };
}
