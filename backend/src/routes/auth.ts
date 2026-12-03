import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { requireAuth } from '../middleware/auth';
import { asyncHandler, rateLimit, validateBody } from '../middleware/common';
import { signToken } from '../middleware/auth';
import { store } from '../store';
import type { UserRecord } from '../types';

const router = Router();

const authLimiter = rateLimit({ windowMs: 15 * 60_000, max: 30, name: 'auth' });

const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

const preferencesSchema = z
  .object({
    defaultTimeframe: z.string().max(8).optional(),
    defaultChartType: z.string().max(24).optional(),
    upColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    downColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    accent: z.string().max(24).optional(),
    compactWatchlist: z.boolean().optional(),
    reduceMotion: z.boolean().optional(),
    currency: z.string().max(8).optional(),
  })
  .partial();

const updateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  preferences: preferencesSchema.optional(),
});

function publicUser(user: UserRecord) {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

router.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body as z.infer<typeof registerSchema>;
    const existing = await store.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await store.createUser({ name, email, passwordHash });
    return res.status(201).json({ token: signToken(user.id, user.email), user: publicUser(user) });
  }),
);

router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await store.findUserByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    return res.json({ token: signToken(user.id, user.email), user: publicUser(user) });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await store.findUserById(req.userId as string);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    return res.json({ user: publicUser(user) });
  }),
);

router.patch(
  '/me',
  requireAuth,
  validateBody(updateSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateSchema>;
    const user = await store.findUserById(req.userId as string);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    const updated = await store.updateUser(user.id, {
      name: body.name,
      preferences: body.preferences
        ? ({ ...user.preferences, ...body.preferences } as UserRecord['preferences'])
        : undefined,
    });
    return res.json({ user: publicUser(updated as UserRecord) });
  }),
);

router.post(
  '/change-password',
  requireAuth,
  validateBody(
    z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    }),
  ),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    const user = await store.findUserById(req.userId as string);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    await store.updateUser(user.id, { passwordHash: await bcrypt.hash(newPassword, 12) });
    return res.json({ ok: true });
  }),
);

router.post(
  '/forgot-password',
  authLimiter,
  validateBody(z.object({ email: z.string().trim().email() })),
  asyncHandler(async (req, res) => {
    const { email } = req.body as { email: string };
    const user = await store.findUserByEmail(email);
    const response: Record<string, unknown> = {
      message: 'If an account exists for that email, a reset link has been issued.',
    };
    if (user) {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      await store.createResetToken(user.id, tokenHash, Date.now() + 30 * 60_000);
      if (!config.isProd) {
        // Development convenience: no mail provider is configured, so the token is
        // returned only outside production. In production plug in an email service.
        response.devResetToken = rawToken;
        response.resetUrl = `/reset-password?token=${rawToken}`;
      }
    }
    return res.json(response);
  }),
);

router.post(
  '/reset-password',
  authLimiter,
  validateBody(
    z.object({
      token: z.string().min(20),
      password: z.string().min(8).max(128),
    }),
  ),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as { token: string; password: string };
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const userId = await store.consumeResetToken(tokenHash);
    if (!userId) return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    await store.updateUser(userId, { passwordHash: await bcrypt.hash(password, 12) });
    return res.json({ ok: true });
  }),
);

export default router;
