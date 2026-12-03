import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type {
  PaperState,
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

/**
 * PostgreSQL adapter (Prisma). Enabled with PERSISTENCE=postgres + DATABASE_URL.
 * The JSON adapter remains the zero-setup default so the app runs with no database.
 */
export class PrismaStore implements Store {
  private prisma = new PrismaClient();

  async init(): Promise<void> {
    await this.prisma.$connect();
  }

  private toUser(row: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    preferences: unknown;
    createdAt: Date;
  }): UserRecord {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.passwordHash,
      preferences: (row.preferences as UserPreferences) ?? {},
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        preferences: (input.preferences ?? {}) as object,
        paperAccount: { create: { state: defaultPaperState() as unknown as object } },
        watchlists: {
          create: {
            name: 'Core Watchlist',
            items: {
              create: defaultWatchlistSymbols().map((symbol, index) => ({
                symbol,
                sortOrder: index,
              })),
            },
          },
        },
      },
    });
    return this.toUser(user);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    return user ? this.toUser(user) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? this.toUser(user) : null;
  }

  async updateUser(
    id: string,
    patch: { name?: string; preferences?: UserPreferences; passwordHash?: string },
  ): Promise<UserRecord | null> {
    const data: Record<string, unknown> = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.passwordHash !== undefined) data.passwordHash = patch.passwordHash;
    if (patch.preferences !== undefined) data.preferences = patch.preferences;
    const user = await this.prisma.user.update({ where: { id }, data });
    return this.toUser(user);
  }

  async listWatchlists(userId: string): Promise<Watchlist[]> {
    const rows = await this.prisma.watchlist.findMany({
      where: { userId },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items: row.items.map((item) => ({ id: item.id, symbol: item.symbol, sortOrder: item.sortOrder })),
    }));
  }

  async createWatchlist(userId: string, name: string, symbols: string[]): Promise<Watchlist> {
    const row = await this.prisma.watchlist.create({
      data: {
        userId,
        name,
        items: {
          create: symbols.map((symbol, index) => ({ symbol, sortOrder: index })),
        },
      },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    });
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items: row.items.map((item) => ({ id: item.id, symbol: item.symbol, sortOrder: item.sortOrder })),
    };
  }

  async renameWatchlist(userId: string, id: string, name: string): Promise<Watchlist | null> {
    const existing = await this.prisma.watchlist.findFirst({ where: { id, userId } });
    if (!existing) return null;
    await this.prisma.watchlist.update({ where: { id }, data: { name } });
    const lists = await this.listWatchlists(userId);
    return lists.find((l) => l.id === id) ?? null;
  }

  async deleteWatchlist(userId: string, id: string): Promise<boolean> {
    const result = await this.prisma.watchlist.deleteMany({ where: { id, userId } });
    return result.count > 0;
  }

  async setWatchlistSymbols(userId: string, id: string, symbols: string[]): Promise<Watchlist | null> {
    const existing = await this.prisma.watchlist.findFirst({ where: { id, userId } });
    if (!existing) return null;
    await this.prisma.$transaction([
      this.prisma.watchlistItem.deleteMany({ where: { watchlistId: id } }),
      this.prisma.watchlistItem.createMany({
        data: symbols.map((symbol, index) => ({ id: randomUUID(), watchlistId: id, symbol, sortOrder: index })),
      }),
    ]);
    const lists = await this.listWatchlists(userId);
    return lists.find((l) => l.id === id) ?? null;
  }

  async getPaperState(userId: string): Promise<PaperState> {
    const row = await this.prisma.paperAccount.findUnique({ where: { userId } });
    if (!row) {
      const state = defaultPaperState();
      await this.prisma.paperAccount.create({ data: { userId, state: state as unknown as object } });
      return state;
    }
    return row.state as unknown as PaperState;
  }

  async savePaperState(userId: string, state: PaperState): Promise<void> {
    await this.prisma.paperAccount.upsert({
      where: { userId },
      create: { userId, state: state as unknown as object },
      update: { state: state as unknown as object },
    });
  }

  async createResetToken(userId: string, tokenHash: string, expiresAt: number): Promise<void> {
    await this.prisma.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt: new Date(expiresAt) },
    });
  }

  async consumeResetToken(tokenHash: string): Promise<string | null> {
    const token = await this.prisma.passwordResetToken.findFirst({
      where: { tokenHash, used: false, expiresAt: { gt: new Date() } },
    });
    if (!token) return null;
    await this.prisma.passwordResetToken.update({ where: { id: token.id }, data: { used: true } });
    return token.userId;
  }
}
