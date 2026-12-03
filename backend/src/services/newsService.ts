import { XMLParser } from 'fast-xml-parser';
import type { NewsArticle } from '../types';
import { SYMBOLS } from '../lib/symbols';

interface FeedDefinition {
  url: string;
  source: string;
  category: NewsArticle['category'];
}

const FEEDS: FeedDefinition[] = [
  { url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', source: 'CoinDesk', category: 'crypto' },
  { url: 'https://cointelegraph.com/rss', source: 'Cointelegraph', category: 'crypto' },
  {
    url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL,TSLA,NVDA,MSFT,AMZN,META,GOOGL&region=US&lang=en-US',
    source: 'Yahoo Finance',
    category: 'stocks',
  },
  { url: 'https://www.fxstreet.com/rss/news', source: 'FXStreet', category: 'forex' },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  cdataPropName: '__cdata',
  trimValues: true,
  parseTagValue: false,
});

let cache: { value: NewsArticle[]; expires: number } | null = null;

function textOf(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return textOf(node[0]);
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (obj.__cdata) return textOf(obj.__cdata);
    if (obj['#text']) return textOf(obj['#text']);
    if (obj['@_href']) return textOf(obj['@_href']);
  }
  return '';
}

function stripHtml(input: string): string {
  return input
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSymbols(text: string): string[] {
  const upper = ` ${text.toUpperCase()} `;
  const found = new Set<string>();
  for (const meta of SYMBOLS) {
    const code = meta.base.toUpperCase();
    // Avoid noisy 1–2 letter matches; require a word boundary.
    if (code.length < 2) continue;
    if (new RegExp(`\\b${code}\\b`).test(upper)) found.add(meta.symbol);
    if (found.size >= 4) break;
  }
  return Array.from(found);
}

function parseFeed(xml: string, feed: FeedDefinition): NewsArticle[] {
  const doc = parser.parse(xml) as Record<string, any>;
  const channel = doc?.rss?.channel ?? doc?.feed;
  if (!channel) return [];
  const rawItems = channel.item ?? channel.entry ?? [];
  const items = Array.isArray(rawItems) ? rawItems : [rawItems];

  return items
    .map((item: any, index: number): NewsArticle | null => {
      const title = stripHtml(textOf(item.title));
      if (!title) return null;
      const link = textOf(item.link) || textOf(item.guid) || '';
      if (!link || !/^https?:/i.test(link)) return null;
      const dateRaw = textOf(item.pubDate) || textOf(item.published) || textOf(item.updated) || '';
      const published = dateRaw ? new Date(dateRaw) : new Date();
      const description = stripHtml(
        textOf(item.description) || textOf(item.summary) || textOf(item['content:encoded']) || '',
      ).slice(0, 260);
      const id = `${feed.source}-${index}-${Buffer.from(link).toString('base64').slice(0, 16)}`;
      return {
        id,
        title,
        url: link,
        source: feed.source,
        summary: description || undefined,
        publishedAt: Number.isNaN(published.getTime())
          ? new Date().toISOString()
          : published.toISOString(),
        category: feed.category,
        symbols: extractSymbols(`${title} ${description}`),
      };
    })
    .filter((article): article is NewsArticle => article !== null);
}

export const newsService = {
  async get(category?: string): Promise<NewsArticle[]> {
    if (!cache || cache.expires < Date.now()) {
      const settled = await Promise.allSettled(
        FEEDS.map(async (feed) => {
          const res = await fetch(feed.url, {
            signal: AbortSignal.timeout(12_000),
            headers: {
              'user-agent': 'Mozilla/5.0 (compatible; NovaTerminal/1.0; +https://example.com)',
              accept: 'application/rss+xml, application/xml, text/xml, */*',
            },
          });
          if (!res.ok) throw new Error(`${feed.source} ${res.status}`);
          const xml = await res.text();
          return parseFeed(xml, feed);
        }),
      );

      const articles = settled
        .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
        .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt))
        .slice(0, 80);

      cache = { value: articles, expires: Date.now() + 5 * 60_000 };
    }

    const all = cache.value;
    return category && category !== 'all'
      ? all.filter((a) => a.category === category)
      : all;
  },
};
