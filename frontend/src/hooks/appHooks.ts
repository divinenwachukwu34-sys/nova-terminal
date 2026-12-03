import { useEffect } from 'react';
import { api } from '../services/api';
import { rsi } from '../indicators/calc';
import { useMarketStore } from '../stores/marketStore';
import { useAlertStore } from '../stores/alertStore';
import { useUiStore } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import { usePaperStore } from '../stores/paperStore';
import { formatPrice } from '../lib/utils';

export function useMarketFeed(): void {
  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let reconnectTimer = 0;
    let attempt = 0;
    let polling = false;

    const { ingest, setFeedStatus } = useMarketStore.getState();

    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const { tickers } = await api.markets.tickers();
        if (!stopped) {
          ingest(tickers);
          if (!socket || socket.readyState !== WebSocket.OPEN) {
            setFeedStatus('degraded', 'polling');
          }
        }
      } catch {
        if (!stopped) setFeedStatus('offline', 'offline');
      } finally {
        polling = false;
      }
    };

    void poll();
    const pollTimer = window.setInterval(poll, 20_000);

    const connect = () => {
      if (stopped) return;
      const explicit = import.meta.env.VITE_WS_URL as string | undefined;
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = explicit || `${protocol}://${window.location.host}/ws`;
      setFeedStatus(attempt === 0 ? 'connecting' : 'degraded', 'websocket');
      try {
        socket = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        attempt = 0;
        if (!stopped) setFeedStatus('live', 'websocket');
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data as string) as {
            type: string;
            tickers?: import('../types').Ticker[];
          };
          if (payload.type === 'tickers' && Array.isArray(payload.tickers)) {
            ingest(payload.tickers);
            setFeedStatus('live', 'websocket');
          }
        } catch {
          /* ignore malformed frames */
        }
      };

      socket.onclose = () => {
        if (stopped) return;
        setFeedStatus('degraded', 'polling');
        scheduleReconnect();
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    const scheduleReconnect = () => {
      if (stopped) return;
      const delay = Math.min(1500 * 1.8 ** attempt, 20_000);
      attempt += 1;
      reconnectTimer = window.setTimeout(connect, delay);
    };

    connect();

    return () => {
      stopped = true;
      window.clearInterval(pollTimer);
      window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, []);
}

export function useAlertsEngine(): void {
  useEffect(() => {
    const { toast } = useUiStore.getState();

    const trigger = (id: string, title: string, message: string) => {
      useAlertStore.getState().markTriggered(id);
      toast({ title, message, tone: 'warning' });
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body: message });
        } catch {
          /* ignore */
        }
      }
    };

    const checkTickers = () => {
      const alerts = useAlertStore.getState().alerts.filter(
        (alert) => alert.enabled && alert.type !== 'rsi',
      );
      if (!alerts.length) return;
      const tickers = useMarketStore.getState().tickers;
      for (const alert of alerts) {
        const ticker = tickers[alert.symbol];
        if (!ticker) continue;
        const value = alert.type === 'price' ? ticker.price : ticker.change24h;
        const hit =
          alert.condition === 'above' ? value >= alert.value : value <= alert.value;
        if (hit) {
          const reading =
            alert.type === 'price'
              ? `${alert.symbol} traded at ${formatPrice(value)}`
              : `${alert.symbol} 24h change reached ${value.toFixed(2)}%`;
          trigger(alert.id, `Alert · ${alert.symbol}`, reading);
        }
      }
    };

    const interval = window.setInterval(checkTickers, 4000);

    const checkRsi = async () => {
      const alerts = useAlertStore
        .getState()
        .alerts.filter((alert) => alert.enabled && alert.type === 'rsi');
      for (const alert of alerts.slice(0, 8)) {
        try {
          const response = await api.markets.candles(alert.symbol, '1h', 200);
          const series = rsi(
            response.candles.map((c) => c.close),
            14,
          );
          const value = [...series].reverse().find((v) => v !== null);
          if (value === null || value === undefined) continue;
          const hit = alert.condition === 'above' ? value >= alert.value : value <= alert.value;
          if (hit) {
            trigger(
              alert.id,
              `RSI alert · ${alert.symbol}`,
              `1H RSI is ${value.toFixed(1)} (${alert.condition} ${alert.value})`,
            );
          }
        } catch {
          /* skip symbol */
        }
      }
    };

    const rsiTimer = window.setInterval(checkRsi, 60_000);
    const kickoff = window.setTimeout(checkRsi, 4000);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(rsiTimer);
      window.clearTimeout(kickoff);
    };
  }, []);
}

export function usePaperSync(): void {
  const user = useAuthStore((state) => state.user);
  useEffect(() => {
    if (!user) return;
    const { sync } = usePaperStore.getState();
    void sync();
    const timer = window.setInterval(() => void sync(), 20_000);
    return () => window.clearInterval(timer);
  }, [user]);
}
