// Vercel serverless entry point. Every /api/* request ends up in this one
// Express app, so local and deployed behaviour stay identical.
import { app } from '../server/app.js';

// Vercel's zero-config router gives this file a single path segment, so
// vercel.json rewrites deeper paths here as /api/__?__p=auth/me. Put the real
// path back before Express routes it.
export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const nested = url.searchParams.get('__p');
  if (nested !== null) {
    url.searchParams.delete('__p');
    req.url = `/api/${nested}${url.search}`;
  }
  return app(req, res);
}
