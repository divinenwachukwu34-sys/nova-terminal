import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { config } from './config';
import { BINANCE_TO_SYMBOL, SYMBOLS } from './lib/symbols';
import { simulatedTicker } from './lib/simulator';
import { applyLiveBinanceTicker, marketService } from './services/marketService';
import type { Ticker } from './types';

interface BinanceMiniTicker {
  s: string;
  c: string;
  o: string;
  h: string;
  l: string;
  v: string;
  q: string;
}

let started = false;

export function attachWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });
  if (started) return wss;
  started = true;

  const send = (socket: WebSocket, tickers: Ticker[]) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'tickers', tickers, at: Date.now() }));
    }
  };

  wss.on('connection', (socket) => {
    send(socket, marketService.snapshot());
    socket.on('error', () => undefined);
  });

  let binanceSocket: WebSocket | null = null;
  let reconnectDelay = 2000;
  let lastBroadcast = 0;

  const connectBinance = () => {
    const url = `${config.binanceWs}/ws/!miniTicker@arr`;
    try {
      binanceSocket = new WebSocket(url, {
        handshakeTimeout: 12_000,
        headers: { 'user-agent': 'NovaTerminal/1.0' },
      });
    } catch {
      scheduleReconnect();
      return;
    }

    binanceSocket.on('open', () => {
      reconnectDelay = 2000;
      // eslint-disable-next-line no-console
      console.log('[nova:ws] connected to Binance market stream');
    });

    binanceSocket.on('message', (buffer) => {
      const now = Date.now();
      if (now - lastBroadcast < 700) return;
      lastBroadcast = now;
      try {
        const rows = JSON.parse(buffer.toString()) as BinanceMiniTicker[];
        if (!Array.isArray(rows)) return;
        const updates: Ticker[] = [];
        for (const row of rows) {
          if (!BINANCE_TO_SYMBOL.has(row.s)) continue;
          const ticker = applyLiveBinanceTicker(
            row.s,
            Number(row.c),
            Number(row.o),
            Number(row.h),
            Number(row.l),
            Number(row.v),
            Number(row.q),
          );
          if (ticker) updates.push(ticker);
        }
        if (updates.length && wss.clients.size) {
          const payload = JSON.stringify({ type: 'tickers', tickers: updates, at: now });
          for (const client of wss.clients) {
            if (client.readyState === WebSocket.OPEN) client.send(payload);
          }
        }
      } catch {
        // ignore malformed frames
      }
    });

    binanceSocket.on('close', () => {
      scheduleReconnect();
    });
    binanceSocket.on('error', () => {
      binanceSocket?.terminate();
    });
  };

  const scheduleReconnect = () => {
    binanceSocket = null;
    setTimeout(connectBinance, reconnectDelay).unref?.();
    reconnectDelay = Math.min(reconnectDelay * 1.7, 30_000);
  };

  connectBinance();

  // Simulated forex / equity ticks, always labelled as such by the payload.
  setInterval(() => {
    if (!wss.clients.size) return;
    const simulated = SYMBOLS.filter((s) => s.category !== 'crypto').map((s) => simulatedTicker(s));
    const payload = JSON.stringify({ type: 'tickers', tickers: simulated, at: Date.now() });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  }, 3000).unref?.();

  // Heartbeat to drop dead connections.
  setInterval(() => {
    for (const client of wss.clients) {
      client.ping();
    }
  }, 30_000).unref?.();

  return wss;
}
