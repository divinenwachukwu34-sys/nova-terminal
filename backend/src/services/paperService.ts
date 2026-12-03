import { randomUUID } from 'node:crypto';
import type {
  OrderSide,
  OrderType,
  PaperOrder,
  PaperPosition,
  PaperState,
  PaperTrade,
  PositionSide,
} from '../types';
import { getMeta } from '../lib/symbols';
import { store, defaultPaperState } from '../store';
import { marketService } from './marketService';

export interface PaperSnapshot extends PaperState {
  equity: PaperState['equity'];
  prices: Record<string, number>;
  unrealizedPnl: number;
  totalEquity: number;
  buyingPower: number;
  returnPct: number;
}

export interface CreateOrderInput {
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}

const EQUITY_LIMIT = 1200;
const MIN_NOTIONAL = 5;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function sign(side: PositionSide): 1 | -1 {
  return side === 'long' ? 1 : -1;
}

function unrealized(position: PaperPosition, price: number): number {
  return sign(position.side) * (price - position.entryPrice) * position.quantity;
}

function pushEquity(state: PaperState, value: number): void {
  const now = Date.now();
  const last = state.equity[state.equity.length - 1];
  if (!last || now - last.t > 60_000 || Math.abs(last.v - value) > 0.01) {
    state.equity.push({ t: now, v: roundMoney(value) });
    if (state.equity.length > EQUITY_LIMIT) state.equity = state.equity.slice(-EQUITY_LIMIT);
  }
}

async function pricesFor(state: PaperState): Promise<Record<string, number>> {
  const symbols = new Set<string>([
    ...state.positions.map((p) => p.symbol),
    ...state.orders.filter((o) => o.status === 'pending').map((o) => o.symbol),
  ]);
  const entries = await Promise.all(
    Array.from(symbols).map(async (symbol) => {
      const price = await marketService.getExecutionPrice(symbol);
      return [symbol, price] as const;
    }),
  );
  const prices: Record<string, number> = {};
  for (const [symbol, price] of entries) {
    if (price !== null) prices[symbol] = price;
  }
  return prices;
}

function snapshot(state: PaperState, prices: Record<string, number>): PaperSnapshot {
  let pnl = 0;
  let margin = 0;
  for (const position of state.positions) {
    const price = prices[position.symbol] ?? position.entryPrice;
    pnl += unrealized(position, price);
    margin += position.margin;
  }
  const totalEquity = state.cash + margin + pnl;
  return {
    ...state,
    orders: state.orders.filter((order) => order.status === 'pending'),
    prices,
    unrealizedPnl: roundMoney(pnl),
    totalEquity: roundMoney(totalEquity),
    buyingPower: roundMoney(state.cash),
    returnPct: state.initialBalance
      ? Number((((totalEquity - state.initialBalance) / state.initialBalance) * 100).toFixed(2))
      : 0,
  };
}

function openPosition(
  state: PaperState,
  input: {
    symbol: string;
    side: PositionSide;
    quantity: number;
    price: number;
    stopLoss?: number;
    takeProfit?: number;
  },
): PaperPosition {
  const margin = input.quantity * input.price;
  state.cash = roundMoney(state.cash - margin);
  const position: PaperPosition = {
    id: randomUUID(),
    symbol: input.symbol,
    side: input.side,
    quantity: input.quantity,
    entryPrice: input.price,
    margin: roundMoney(margin),
    stopLoss: input.stopLoss,
    takeProfit: input.takeProfit,
    openedAt: new Date().toISOString(),
  };
  state.positions.push(position);
  return position;
}

function closePositionInternal(
  state: PaperState,
  position: PaperPosition,
  price: number,
  reason: PaperTrade['reason'],
): PaperTrade {
  const pnl = roundMoney(unrealized(position, price));
  state.cash = roundMoney(state.cash + position.margin + pnl);
  state.realizedPnl = roundMoney(state.realizedPnl + pnl);
  state.positions = state.positions.filter((p) => p.id !== position.id);
  const trade: PaperTrade = {
    id: randomUUID(),
    symbol: position.symbol,
    side: position.side,
    quantity: position.quantity,
    entryPrice: position.entryPrice,
    exitPrice: price,
    pnl,
    reason,
    openedAt: position.openedAt,
    closedAt: new Date().toISOString(),
  };
  state.trades.unshift(trade);
  if (state.trades.length > 500) state.trades = state.trades.slice(0, 500);
  return trade;
}

export const paperService = {
  async get(userId: string): Promise<PaperSnapshot> {
    const state = await store.getPaperState(userId);
    const prices = await pricesFor(state);
    return snapshot(state, prices);
  },

  /**
   * Processes pending limit orders, stop-loss / take-profit triggers and records
   * an equity point. Called when the terminal polls the paper account.
   */
  async sync(userId: string): Promise<PaperSnapshot> {
    const state = await store.getPaperState(userId);
    const prices = await pricesFor(state);
    let changed = false;

    // Fill pending limit entry orders.
    for (const order of [...state.orders]) {
      if (order.status !== 'pending') continue;
      const price = prices[order.symbol];
      if (!price) continue;
      const fills = order.side === 'buy' ? price <= order.limitPrice : price >= order.limitPrice;
      if (!fills) continue;
      const margin = order.quantity * order.limitPrice;
      if (margin > state.cash) continue;
      openPosition(state, {
        symbol: order.symbol,
        side: order.side === 'buy' ? 'long' : 'short',
        quantity: order.quantity,
        price: order.limitPrice,
        stopLoss: order.stopLoss,
        takeProfit: order.takeProfit,
      });
      order.status = 'filled';
      changed = true;
    }

    // Trigger SL / TP.
    for (const position of [...state.positions]) {
      const price = prices[position.symbol];
      if (!price) continue;
      if (position.stopLoss) {
        const hit = position.side === 'long' ? price <= position.stopLoss : price >= position.stopLoss;
        if (hit) {
          closePositionInternal(state, position, position.stopLoss, 'stop-loss');
          changed = true;
          continue;
        }
      }
      if (position.takeProfit) {
        const hit = position.side === 'long' ? price >= position.takeProfit : price <= position.takeProfit;
        if (hit) {
          closePositionInternal(state, position, position.takeProfit, 'take-profit');
          changed = true;
        }
      }
    }

    const snap = snapshot(state, prices);
    pushEquity(state, snap.totalEquity);
    state.updatedAt = new Date().toISOString();
    await store.savePaperState(userId, state);
    return snapshot(state, prices);
  },

  async placeOrder(userId: string, input: CreateOrderInput): Promise<{
    order?: PaperOrder;
    position?: PaperPosition;
    snapshot: PaperSnapshot;
  }> {
    const meta = getMeta(input.symbol);
    if (!meta) throw Object.assign(new Error('Unknown instrument'), { status: 400 });
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw Object.assign(new Error('Quantity must be greater than zero'), { status: 400 });
    }

    const state = await store.getPaperState(userId);
    const price = await marketService.getExecutionPrice(meta.symbol);
    if (!price) throw Object.assign(new Error('Price unavailable for this instrument'), { status: 503 });

    if (input.type === 'limit') {
      if (!input.limitPrice || input.limitPrice <= 0) {
        throw Object.assign(new Error('A valid limit price is required'), { status: 400 });
      }
      if (input.side === 'buy' && input.limitPrice > price * 1.25) {
        throw Object.assign(new Error('Buy limit is more than 25% above market'), { status: 400 });
      }
      if (input.side === 'sell' && input.limitPrice < price * 0.75) {
        throw Object.assign(new Error('Sell limit is more than 25% below market'), { status: 400 });
      }
      const order: PaperOrder = {
        id: randomUUID(),
        symbol: meta.symbol,
        side: input.side,
        type: 'limit',
        quantity: input.quantity,
        limitPrice: input.limitPrice,
        stopLoss: input.stopLoss,
        takeProfit: input.takeProfit,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      state.orders.unshift(order);
      state.updatedAt = new Date().toISOString();
      await store.savePaperState(userId, state);
      const prices = await pricesFor(state);
      return { order, snapshot: snapshot(state, prices) };
    }

    const notional = input.quantity * price;
    if (notional < MIN_NOTIONAL) {
      throw Object.assign(new Error(`Minimum notional is $${MIN_NOTIONAL}`), { status: 400 });
    }
    if (notional > state.cash) {
      throw Object.assign(
        new Error(`Insufficient buying power. Required $${notional.toFixed(2)}, available $${state.cash.toFixed(2)}`),
        { status: 400 },
      );
    }

    if (input.stopLoss) {
      const valid = input.side === 'buy' ? input.stopLoss < price : input.stopLoss > price;
      if (!valid) throw Object.assign(new Error('Stop-loss is on the wrong side of the market'), { status: 400 });
    }
    if (input.takeProfit) {
      const valid = input.side === 'buy' ? input.takeProfit > price : input.takeProfit < price;
      if (!valid) throw Object.assign(new Error('Take-profit is on the wrong side of the market'), { status: 400 });
    }

    const position = openPosition(state, {
      symbol: meta.symbol,
      side: input.side === 'buy' ? 'long' : 'short',
      quantity: input.quantity,
      price,
      stopLoss: input.stopLoss,
      takeProfit: input.takeProfit,
    });
    state.updatedAt = new Date().toISOString();
    const prices = await pricesFor(state);
    pushEquity(state, snapshot(state, prices).totalEquity);
    await store.savePaperState(userId, state);
    return { position, snapshot: snapshot(state, prices) };
  },

  async cancelOrder(userId: string, orderId: string): Promise<PaperSnapshot> {
    const state = await store.getPaperState(userId);
    const order = state.orders.find((o) => o.id === orderId && o.status === 'pending');
    if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
    order.status = 'cancelled';
    state.updatedAt = new Date().toISOString();
    await store.savePaperState(userId, state);
    const prices = await pricesFor(state);
    return snapshot(state, prices);
  },

  async closePosition(userId: string, positionId: string): Promise<PaperSnapshot> {
    const state = await store.getPaperState(userId);
    const position = state.positions.find((p) => p.id === positionId);
    if (!position) throw Object.assign(new Error('Position not found'), { status: 404 });
    const price = await marketService.getExecutionPrice(position.symbol);
    if (!price) throw Object.assign(new Error('Price unavailable'), { status: 503 });
    closePositionInternal(state, position, price, 'manual');
    state.updatedAt = new Date().toISOString();
    const prices = await pricesFor(state);
    pushEquity(state, snapshot(state, prices).totalEquity);
    await store.savePaperState(userId, state);
    return snapshot(state, prices);
  },

  async updatePosition(
    userId: string,
    positionId: string,
    patch: { stopLoss?: number | null; takeProfit?: number | null },
  ): Promise<PaperSnapshot> {
    const state = await store.getPaperState(userId);
    const position = state.positions.find((p) => p.id === positionId);
    if (!position) throw Object.assign(new Error('Position not found'), { status: 404 });
    if (patch.stopLoss === null) delete position.stopLoss;
    else if (typeof patch.stopLoss === 'number') position.stopLoss = patch.stopLoss;
    if (patch.takeProfit === null) delete position.takeProfit;
    else if (typeof patch.takeProfit === 'number') position.takeProfit = patch.takeProfit;
    state.updatedAt = new Date().toISOString();
    await store.savePaperState(userId, state);
    const prices = await pricesFor(state);
    return snapshot(state, prices);
  },

  async reset(userId: string): Promise<PaperSnapshot> {
    const state = defaultPaperState();
    await store.savePaperState(userId, state);
    const prices = await pricesFor(state);
    return snapshot(state, prices);
  },
};
