import type {
  PaperState,
  ResetTokenRecord,
  UserPreferences,
  UserRecord,
  Watchlist,
} from '../types';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  preferences?: UserPreferences;
}

export interface Store {
  init(): Promise<void>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  updateUser(
    id: string,
    patch: { name?: string; preferences?: UserPreferences; passwordHash?: string },
  ): Promise<UserRecord | null>;

  listWatchlists(userId: string): Promise<Watchlist[]>;
  createWatchlist(userId: string, name: string, symbols: string[]): Promise<Watchlist>;
  renameWatchlist(userId: string, id: string, name: string): Promise<Watchlist | null>;
  deleteWatchlist(userId: string, id: string): Promise<boolean>;
  setWatchlistSymbols(userId: string, id: string, symbols: string[]): Promise<Watchlist | null>;

  getPaperState(userId: string): Promise<PaperState>;
  savePaperState(userId: string, state: PaperState): Promise<void>;

  createResetToken(userId: string, tokenHash: string, expiresAt: number): Promise<void>;
  consumeResetToken(tokenHash: string): Promise<string | null>;
}

export function defaultPaperState(initialBalance = 100_000): PaperState {
  const now = new Date().toISOString();
  return {
    initialBalance,
    cash: initialBalance,
    realizedPnl: 0,
    positions: [],
    orders: [],
    trades: [],
    equity: [{ t: Date.now(), v: initialBalance }],
    updatedAt: now,
  };
}

export function defaultWatchlistSymbols(): string[] {
  return ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'NVDA', 'EUR/USD', 'XAU/USD'];
}

export { type ResetTokenRecord };
