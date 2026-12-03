import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

interface TokenPayload {
  sub: string;
  email: string;
}

export function signToken(userId: string, email: string): string {
  return jwt.sign({ email } as object, config.jwtSecret, {
    subject: userId,
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function readToken(req: Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as TokenPayload & { sub: string };
    if (!payload.sub) return null;
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const payload = readToken(req);
  if (!payload) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  req.userId = payload.sub;
  req.userEmail = payload.email;
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const payload = readToken(req);
  if (payload) {
    req.userId = payload.sub;
    req.userEmail = payload.email;
  }
  next();
}
