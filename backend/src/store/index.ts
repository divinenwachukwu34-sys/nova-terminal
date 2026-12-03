import { config } from '../config';
import { JsonStore } from './jsonStore';
import { PrismaStore } from './prismaStore';
import type { Store } from './store';

export { defaultPaperState, defaultWatchlistSymbols, type Store } from './store';

export const store: Store =
  config.persistence === 'postgres' && config.databaseUrl ? new PrismaStore() : new JsonStore();

export async function initStore(): Promise<void> {
  await store.init();
  // eslint-disable-next-line no-console
  console.log(
    `[nova:store] using ${config.persistence === 'postgres' ? 'PostgreSQL (Prisma)' : 'JSON file store'}`,
  );
}
