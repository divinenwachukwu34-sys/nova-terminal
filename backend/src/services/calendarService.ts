import { XMLParser } from 'fast-xml-parser';
import type { EconomicEvent } from '../types';

const parser = new XMLParser({
  ignoreAttributes: false,
  cdataPropName: '__cdata',
  trimValues: true,
  parseTagValue: false,
});

let cache: { value: EconomicEvent[]; expires: number } | null = null;

function textOf(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return textOf(node[0]);
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (obj.__cdata) return textOf(obj.__cdata);
    if (obj['#text']) return textOf(obj['#text']);
  }
  return '';
}

const CURRENCY_COUNTRY: Record<string, string> = {
  USD: 'United States',
  EUR: 'Eurozone',
  GBP: 'United Kingdom',
  JPY: 'Japan',
  CHF: 'Switzerland',
  AUD: 'Australia',
  CAD: 'Canada',
  NZD: 'New Zealand',
  CNY: 'China',
  All: 'Global',
};

/**
 * Convert ForexFactory's ET wall-clock time into an ISO timestamp.
 * `date` is MM-DD-YYYY and `time` is e.g. "8:30am" (America/New_York).
 */
function toIso(date: string, time: string): string | null {
  const dm = date.match(/(\d{2})-(\d{2})-(\d{4})/);
  if (!dm) return null;
  const [, month, day, year] = dm;
  const tm = time.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  let hour = 0;
  let minute = 0;
  if (tm) {
    hour = Number(tm[1]) % 12;
    minute = Number(tm[2]);
    if (tm[3].toLowerCase() === 'pm') hour += 12;
  }
  // Build a UTC guess, then correct using the actual New York offset for that date.
  const guess = Date.UTC(Number(year), Number(month) - 1, Number(day), hour, minute);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(guess));
  const nyHour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const nyMinute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const offsetMinutes = (hour * 60 + minute - (nyHour * 60 + nyMinute));
  return new Date(guess + offsetMinutes * 60_000).toISOString();
}

function normalizeImpact(value: string): EconomicEvent['impact'] {
  const v = value.toLowerCase();
  if (v.includes('high')) return 'high';
  if (v.includes('medium') || v.includes('med')) return 'medium';
  return 'low';
}

export const calendarService = {
  async get(): Promise<EconomicEvent[]> {
    if (cache && cache.expires > Date.now()) return cache.value;

    const res = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.xml', {
      signal: AbortSignal.timeout(12_000),
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; NovaTerminal/1.0)',
        accept: 'application/xml, text/xml, */*',
      },
    });
    if (!res.ok) throw new Error(`Calendar feed ${res.status}`);
    const xml = await res.text();
    const doc = parser.parse(xml) as { weeklyevents?: { event?: unknown[] | unknown } };
    const raw = doc.weeklyevents?.event ?? [];
    const items = Array.isArray(raw) ? raw : [raw];

    const events = items
      .map((item, index): EconomicEvent | null => {
        const ev = item as Record<string, unknown>;
        const title = textOf(ev.title);
        const date = textOf(ev.date);
        const time = textOf(ev.time);
        if (!title) return null;
        const iso = toIso(date, time);
        if (!iso) return null;
        const currency = textOf(ev.country) || 'All';
        return {
          id: `${index}-${iso}-${title.slice(0, 24)}`,
          title,
          country: CURRENCY_COUNTRY[currency] ?? currency,
          currency,
          impact: normalizeImpact(textOf(ev.impact)),
          date: iso,
          actual: textOf(ev.actual) || undefined,
          forecast: textOf(ev.forecast) || undefined,
          previous: textOf(ev.previous) || undefined,
          category: 'economic',
        };
      })
      .filter((e): e is EconomicEvent => e !== null);

    events.sort((a, b) => +new Date(a.date) - +new Date(b.date));
    cache = { value: events, expires: Date.now() + 60 * 60_000 };
    return events;
  },
};
