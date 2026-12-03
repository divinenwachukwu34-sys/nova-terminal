import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  PaperState,
  ResetTokenRecord,
  UserPreferences,
  UserRecord,
  Watchlist,
} from '../types';
import {
  CreateUserInput,
  Store,
  defaultPaperState,
  defaultWatchlistSymbols,
} from './store';

interface JsonDatabase {
  users: UserRecord[];
  watchlists: Watchlist[];
  paperAccounts: Record<string, PaperState>;
  resetTokens: ResetTokenRecord[];
}

const EMPTY: JsonDatabase = {
  users: [],
  watchlists: [],
  paperAccounts: {},
  resetTokens: [],
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export class JsonStore implements Store {
  private db: JsonDatabase = structuredClone(EMPTY);
  private writeQueue: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      const raw = await fs.readFile(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<JsonDatabase>;
      this.db = { ...structuredClone(EMPTY), ...parsed };
    } catch {
      await this.flush();
    }
  }

  private async flush(): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      const tmp = `${DB_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(this.db, null, 2), 'utf8');
      await fs.rename(tmp, DB_FILE);
    });
    return this.writeQueue;
  }

  private makeWatchlist(userId: string, name: string, symbols: string[]): Watchlist {
    const now = new Date().toISOString();
    return {
      id: randomUUID(),
      userId,
      name,
      items: symbols.map((symbol, index) => ({
        id: randomUUID(),
        symbol,
        sortOrder: index,
      })),
      createdAt: now,
      updatedAt: now,
    };
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = {
      id: randomUUID(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      preferences: input.preferences ?? {},
      createdAt: new Date().toISOString(),
    };
    this.db.users.push(user);
    this.db.paperAccounts[user.id] = defaultPaperState();
    this.db.watchlists.push(this.makeWatchlist(user.id, 'Core Watchlist', defaultWatchlistSymbols()));
    await this.flush();
    return user;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.db.users.find((u) => u.email === email.toLowerCase()) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.db.users.find((u) => u.id === id) ?? null;
  }

  async updateUser(
    id: string,
    patch: { name?: string; preferences?: UserPreferences; passwordHash?: string },
  ): Promise<UserRecord | null> {
    const user = this.db.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.name !== undefined) user.name = patch.name;
    if (patch.preferences !== undefined) user.preferences = patch.preferences;
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    await this.flush();
    return user;
  }

  async listWatchlists(userId: string): Promise<Watchlist[]> {
    return this.db.watchlists
      .filter((w) => w.userId === userId)
      .map((w) => ({ ...w, items: [...w.items].sort((a, b) => a.sortOrder - b.sortOrder) }));
  }

  async createWatchlist(userId: string, name: string, symbols: string[]): Promise<Watchlist> {
    const list = this.makeWatchlist(userId, name, symbols);
    this.db.watchlists.push(list);
    await this.flush();
    return list;
  }

  async renameWatchlist(userId: string, id: string, name: string): Promise<Watchlist | null> {
    const list = this.db.watchlists.find((w) => w.id === id && w.userId === userId);
    if (!list) return null;
    list.name = name;
    list.updatedAt = new Date().toISOString();
    await this.flush();
    return list;
  }

  async deleteWatchlist(userId: string, id: string): Promise<boolean> {
    const before = this.db.watchlists.length;
    this.db.watchlists = this.db.watchlists.filter((w) => !(w.id === id && w.userId === userId));
    const changed = this.db.watchlists.length !== before;
    if (changed) await this.flush();
    return changed;
  }

  async setWatchlistSymbols(userId: string, id: string, symbols: string[]): Promise<Watchlist | null> {
    const list = this.db.watchlists.find((w) => w.id === id && w.userId === userId);
    if (!list) return null;
    list.items = symbols.map((symbol, index) => ({
      id: randomUUID(),
      symbol,
      sortOrder: index,
    }));
    list.updatedAt = new Date().toISOString();
    await this.flush();
    return list;
  }

  async getPaperState(userId: string): Promise<PaperState> {
    if (!this.db.paperAccounts[userId]) {
      this.db.paperAccounts[userId] = defaultPaperState();
      await this.flush();
    }
    return structuredClone(this.db.paperAccounts[userId]);
  }

  async savePaperState(userId: string, state: PaperState): Promise<void> {
    this.db.paperAccounts[userId] = structuredClone(state);
    await this.flush();
  }

  async createResetToken(userId: string, tokenHash: string, expiresAt: number): Promise<void> {
    this.db.resetTokens.push({ userId, tokenHash, expiresAt, used: false });
    await this.flush();
  }

  async consumeResetToken(tokenHash: string): Promise<string | null> {
    const token = this.db.resetTokens.find(
      (t) => t.tokenHash === tokenHash && !t.used && t.expiresAt > Date.now(),
    );
    if (!token) return null;
    token.used = true;
    await this.flush();
    return token.userId;
  }
}
