import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { forbidden, wrap } from '../lib/http.js';
import { env } from '../env.js';

export const cronRouter = Router();

/**
 * Reminder sweep. Vercel Cron calls this once a day on the Hobby plan; the
 * reception screen can call the same endpoint on demand during a demo.
 * * Delivery is intentionally dry-run only; WhatsApp Business Cloud sending
 * has not yet been implemented.
 */
export async function processDueReminders({ now = new Date(), limit = 50 } = {}) {
  const due = await prisma.reminder.findMany({
    where: { status: 'PENDING', scheduledFor: { lte: now } },
    orderBy: { scheduledFor: 'asc' },
    take: limit,
    include: {
      appointment: {
        select: {
          id: true,
          status: true,
          startsAt: true,
          reference: true,
          contactPhone: true,
        },
      },
    },
  });

  let simulated = 0;
  let skipped = 0;

  for (const reminder of due) {
    const active = ['PENDING', 'CONFIRMED'].includes(reminder.appointment.status);
    const appointmentHasPassed = reminder.appointment.startsAt <= now;

    if (!active || appointmentHasPassed) {
      const skippedReminder = await prisma.reminder.updateMany({
        where: { id: reminder.id, status: 'PENDING' },
        data: {
          status: 'SKIPPED',
          error: !active
            ? 'Appointment is no longer active.'
            : 'Appointment has already started or passed.',
        },
      });

      if (skippedReminder.count === 1) {
        skipped += 1;
      }
      continue;
    }

    // Dry run only: no WhatsApp message is sent and no reminder is marked SENT.
    simulated += 1;
  }

  return {
    considered: due.length,
    sent: 0,
    simulated,
    skipped,
    mode: 'dry-run',
  };
}

async function runSweep(req, res) {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!env.CRON_SECRET || token !== env.CRON_SECRET) throw forbidden('Invalid cron credentials.');

  const result = await processDueReminders();
  res.json(result);
}

// Vercel Cron issues GET requests; the reception demo button posts the same sweep.
cronRouter.get('/reminders', wrap(runSweep));
cronRouter.post('/reminders', wrap(runSweep));
