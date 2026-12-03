import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

interface SparkEntry {
  closes: number[];
  source: string;
  at: number;
}

const cache = new Map<string, SparkEntry>();
const TTL = 5 * 60_000;

export function useSparklines(symbols: string[]) {
  const key = symbols.join(',');
  const [data, setData] = useState<Record<string, { closes: number[]; source: string }>>(() => {
    const seed: Record<string, { closes: number[]; source: string }> = {};
    for (const symbol of symbols) {
      const hit = cache.get(symbol);
      if (hit) seed[symbol] = { closes: hit.closes, source: hit.source };
    }
    return seed;
  });
  const fetching = useRef(false);

  useEffect(() => {
    if (!symbols.length) return;
    let cancelled = false;
    const seed: Record<string, { closes: number[]; source: string }> = {};
    for (const symbol of symbols) {
      const hit = cache.get(symbol);
      if (hit) seed[symbol] = { closes: hit.closes, source: hit.source };
    }
    setData(seed);

    const missing = symbols.filter((symbol) => {
      const hit = cache.get(symbol);
      return !hit || Date.now() - hit.at > TTL;
    });
    if (!missing.length || fetching.current) return;

    fetching.current = true;
    api.markets
      .sparklines(missing)
      .then(({ sparklines }) => {
        if (cancelled) return;
        const next = { ...seed };
        for (const [symbol, value] of Object.entries(sparklines)) {
          cache.set(symbol, { ...value, at: Date.now() });
          next[symbol] = { closes: value.closes, source: value.source };
        }
        setData(next);
      })
      .catch(() => undefined)
      .finally(() => {
        fetching.current = false;
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return data;
}
