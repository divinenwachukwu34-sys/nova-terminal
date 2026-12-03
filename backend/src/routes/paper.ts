import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { asyncHandler, validateBody } from '../middleware/common';
import { paperService } from '../services/paperService';

const router = Router();
router.use(requireAuth);

const orderSchema = z.object({
  symbol: z.string().trim().min(2).max(20),
  side: z.enum(['buy', 'sell']),
  type: z.enum(['market', 'limit']),
  quantity: z.number().positive().max(1_000_000_000),
  limitPrice: z.number().positive().optional(),
  stopLoss: z.number().positive().optional(),
  takeProfit: z.number().positive().optional(),
});

const idOf = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const snapshot = await paperService.get(req.userId as string);
    res.json(snapshot);
  }),
);

router.post(
  '/sync',
  asyncHandler(async (req, res) => {
    res.json(await paperService.sync(req.userId as string));
  }),
);

router.post(
  '/orders',
  validateBody(orderSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof orderSchema>;
    const result = await paperService.placeOrder(req.userId as string, body);
    res.status(201).json(result);
  }),
);

router.delete(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    res.json(await paperService.cancelOrder(req.userId as string, idOf(req.params.id)));
  }),
);

router.post(
  '/positions/:id/close',
  asyncHandler(async (req, res) => {
    res.json(await paperService.closePosition(req.userId as string, idOf(req.params.id)));
  }),
);

router.patch(
  '/positions/:id',
  validateBody(
    z.object({
      stopLoss: z.number().positive().nullable().optional(),
      takeProfit: z.number().positive().nullable().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const body = req.body as { stopLoss?: number | null; takeProfit?: number | null };
    res.json(await paperService.updatePosition(req.userId as string, idOf(req.params.id), body));
  }),
);

router.post(
  '/reset',
  asyncHandler(async (req, res) => {
    res.json(await paperService.reset(req.userId as string));
  }),
);

export default router;
