import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword, issueSession, setSessionCookie, clearSessionCookie } from '../lib/auth.js';
import { badRequest, conflict, unauthorized, wrap } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { normalizePhone } from '../lib/phone.js';
import { rateLimit } from '../middleware/rate-limit.js';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  phone: z.string().trim().max(30).optional(),
  preferredLanguage: z.enum(['en', 'ar']).default('en'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName,
  phone: user.phone,
  role: user.role,
  preferredLanguage: user.preferredLanguage,
});

authRouter.post(
  '/register',
  rateLimit({ key: 'register', limit: 8, windowMs: 10 * 60_000 }),
  wrap(async (req, res) => {
    const data = registerSchema.parse(req.body ?? {});

    const phone = data.phone ? normalizePhone(data.phone) : null;
    if (data.phone && !phone) throw badRequest('Enter a valid mobile number.');

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw conflict('An account with this email already exists.', 'EMAIL_IN_USE');

    const user = await prisma.user.create({
      data: {
        email: data.email,
        fullName: data.fullName,
        phone,
        role: 'PATIENT',
        preferredLanguage: data.preferredLanguage,
        passwordHash: await hashPassword(data.password),
      },
    });

    setSessionCookie(res, await issueSession(user));
    res.status(201).json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/login',
  rateLimit({ key: 'login', limit: 12, windowMs: 10 * 60_000 }),
  wrap(async (req, res) => {
    const data = loginSchema.parse(req.body ?? {});

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    const valid = user ? await verifyPassword(data.password, user.passwordHash) : false;
    if (!user || !valid) throw unauthorized('Email or password is incorrect.');

    setSessionCookie(res, await issueSession(user));
    res.json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/logout',
  wrap(async (req, res) => {
    if (req.user) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { sessionVersion: { increment: 1 } },
      });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});
