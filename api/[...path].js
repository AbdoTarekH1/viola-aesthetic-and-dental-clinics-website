// Vercel serverless entry point. The catch-all filename routes every /api/*
// request (including /api/cron/reminders) to this one Express app, so local and
// deployed behaviour stay identical.
import { app } from '../server/app.js';

export default app;
