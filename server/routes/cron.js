import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { forbidden, wrap } from '../lib/http.js';
import { env } from '../env.js';

export const cronRouter = Router();

/**
 * Reminder sweep. Vercel Cron calls this once a day on the Hobby plan; the
 * reception screen can call the same endpoint on demand during a demo.
 * Delivery is a dry run until WhatsApp Business Cloud credentials exist.
 */
export async function processDueReminders({ now = new Date(), limit = 50 } = {}) {
  const due = await prisma.reminder.findMany({
    where: { status: 'PENDING', scheduledFor: { lte: now } },
    orderBy: { scheduledFor: 'asc' },
    take: limit,
    include: { appointment: { select: { id: true, status: true, reference: true, contactPhone: true } } },
  });

  let sent = 0;
  let skipped = 0;

  for (const reminder of due) {
    const active = ['PENDING', 'CONFIRMED'].includes(reminder.appointment.status);
    if (!active) {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { status: 'SKIPPED', error: 'Appointment is no longer active.' },
      });
      skipped += 1;
      continue;
    }

    await prisma.reminder.update({
      where: { id: reminder.id },
      data: {
        status: 'SENT',
        sentAt: now,
        channel: 'whatsapp-dry-run',
        error: process.env.WHATSAPP_TOKEN ? null : 'Dry run: WhatsApp Cloud API credentials not configured.',
      },
    });
    sent += 1;
  }

  return { considered: due.length, sent, skipped, mode: process.env.WHATSAPP_TOKEN ? 'live' : 'dry-run' };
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
