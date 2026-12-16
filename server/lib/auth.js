import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { env, isProduction, SESSION_COOKIE, SESSION_TTL_SECONDS } from '../env.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ALGORITHM = 'HS256';

export const hashPassword = (plain) => bcrypt.hash(plain, 12);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

/**
 * The token carries role and sessionVersion so the server can invalidate every
 * existing token for a user by incrementing one column — no session table needed.
 */
export async function issueSession(user) {
  return new SignJWT({ role: user.role, sv: user.sessionVersion })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(user.id)
    .setIssuer(env.JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
}

export async function readSession(token) {
  try {
    const { payload } = await jwtVerify(token, secret, { issuer: env.JWT_ISSUER, algorithms: [ALGORITHM] });
    if (!payload.sub || typeof payload.sv !== 'number') return null;
    return { userId: payload.sub, role: payload.role, sessionVersion: payload.sv };
  } catch {
    return null;
  }
}

const crossSiteCookies = isProduction && env.ALLOWED_ORIGINS.length > 0;

const sessionCookieOptions = {
  httpOnly: true,
  sameSite: crossSiteCookies ? 'none' : 'lax',
  secure: isProduction,
  path: '/',
};

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    ...sessionCookieOptions,
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
}
