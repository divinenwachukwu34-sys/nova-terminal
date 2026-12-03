import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { asyncHandler, validateBody } from '../middleware/common';
import { store } from '../store';
import { getMeta } from '../lib/symbols';

const router = Router();
router.use(requireAuth);

const symbolsSchema = z
  .array(z.string().trim())
  .max(60)
  .transform((symbols) => {
    const valid = symbols.filter((s) => getMeta(s));
    return Array.from(new Set(valid.map((s) => s.toUpperCase())));
  });

const createSchema = z.object({
  name: z.string().trim().min(1).max(40),
  symbols: symbolsSchema.optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  symbols: symbolsSchema.optional(),
});

const idOf = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ watchlists: await store.listWatchlists(req.userId as string) });
  }),
);

router.post(
  '/',
  validateBody(createSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createSchema>;
    const list = await store.createWatchlist(req.userId as string, body.name, body.symbols ?? []);
    res.status(201).json({ watchlist: list });
  }),
);

router.patch(
  '/:id',
  validateBody(updateSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateSchema>;
    const userId = req.userId as string;
    const id = idOf(req.params.id);
    let list = null;
    if (body.name) list = await store.renameWatchlist(userId, id, body.name);
    if (body.symbols) list = await store.setWatchlistSymbols(userId, id, body.symbols);
    if (!list) return res.status(404).json({ error: 'Watchlist not found' });
    return res.json({ watchlist: list });
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const removed = await store.deleteWatchlist(req.userId as string, idOf(req.params.id));
    if (!removed) return res.status(404).json({ error: 'Watchlist not found' });
    return res.json({ ok: true });
  }),
);

export default router;
