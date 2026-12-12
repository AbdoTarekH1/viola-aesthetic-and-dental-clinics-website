import { prisma } from '../lib/prisma.js';
import { readSession } from '../lib/auth.js';
import { forbidden, unauthorized } from '../lib/http.js';
import { SESSION_COOKIE } from '../env.js';

/** Attaches req.user when a valid, non-stale session cookie is present. */
export async function attachUser(req, _res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return next();

    const session = await readSession(token);
    if (!session) return next();

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        sessionVersion: true,
        preferredLanguage: true,
      },
    });

    // A stale sessionVersion means the account was logged out or its role changed.
    if (!user || user.sessionVersion !== session.sessionVersion) return next();

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  return next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden('This area is limited to clinic staff.'));
    return next();
  };
}
