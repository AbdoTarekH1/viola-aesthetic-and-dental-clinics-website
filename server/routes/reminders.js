import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { wrap } from '../lib/http.js';
import { requireRole } from '../middleware/auth.js';

export const remindersRouter = Router();

const statusSchema = z.enum(['PENDING', 'SENT', 'FAILED', 'SKIPPED']);

/** Read-only reminder monitor for reception. Delivery stays on /api/cron/reminders. */
remindersRouter.get(
  '/',
  requireRole('RECEPTION', 'ADMIN'),
  wrap(async (req, res) => {
    const status = statusSchema.optional().parse(req.query.status || undefined);

    const reminders = await prisma.reminder.findMany({
      where: status ? { status } : {},
      orderBy: { scheduledFor: 'asc' },
      include: {
        appointment: {
          select: {
            id: true,
            reference: true,
            startsAt: true,
            status: true,
            contactPhone: true,
            patient: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    res.json({ count: reminders.length, reminders });
  }),
);
