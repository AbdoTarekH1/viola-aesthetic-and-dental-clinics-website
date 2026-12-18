import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, forbidden, notFound, wrap } from '../lib/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ACTIVE_STATUSES, availabilityFor, formatAppointment } from '../lib/availability.js';
import { normalizePhone } from '../lib/phone.js';
import { localDateString } from '../lib/time.js';

export const appointmentsRouter = Router();

const createSchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime({ offset: true }),
  contactPhone: z.string().trim().max(30),
  reminderConsent: z.boolean().default(false),
});

const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;

function bookingReference() {
  return `VC-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function isOverlapError(error) {
  const text = `${error?.message ?? ''} ${error?.meta?.message ?? ''}`;
  return (
    error?.code === '23P01' ||
    error?.meta?.code === '23P01' ||
    text.includes('23P01') ||
    text.includes('appointments_no_overlap')
  );
}

appointmentsRouter.get(
  '/availability',
  wrap(async (req, res) => {
    const { doctorId, serviceId, date } = req.query;
    if (!doctorId || !serviceId || !date) {
      throw badRequest('doctorId, serviceId and date are required.');
    }

    const result = await availabilityFor({
      doctorId: String(doctorId),
      serviceId: String(serviceId),
      date: String(date),
    });

    res.json(result);
  }),
);

appointmentsRouter.post(
  '/',
  requireAuth,
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body ?? {});

    const startsAt = new Date(data.startsAt);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
      throw badRequest('Choose a time in the future.');
    }

    const phone = normalizePhone(data.contactPhone);
    if (!phone) {
      throw badRequest(
        'Enter a valid Egyptian mobile number, for example 011 3382 9940 or +201133829940.',
      );
    }
    if (data.reminderConsent && !phone) {
      throw badRequest('A valid phone number is required for WhatsApp reminders.');
    }

    const date = localDateString(startsAt);
    const availability = await availabilityFor({
      doctorId: data.doctorId,
      serviceId: data.serviceId,
      date,
    });

    const slot = availability.slots.find((entry) => new Date(entry.start).getTime() === startsAt.getTime());
    if (!slot) {
      throw conflict('That slot is no longer available. Please choose another time.', 'SLOT_UNAVAILABLE');
    }

    try {
      const appointment = await prisma.$transaction(async (tx) => {
        const created = await tx.appointment.create({
          data: {
            reference: bookingReference(),
            patientId: req.user.id,
            doctorId: data.doctorId,
            serviceId: data.serviceId,
            startsAt,
            endsAt: new Date(slot.end),
            status: 'PENDING',
            reminderConsent: data.reminderConsent,
            contactPhone: phone,
          },
          include: {
            doctor: { include: { user: { select: { fullName: true } } } },
            service: true,
          },
        });

        if (data.reminderConsent) {
          await tx.reminder.create({
            data: {
              appointmentId: created.id,
              channel: 'whatsapp',
              scheduledFor: new Date(startsAt.getTime() - REMINDER_LEAD_MS),
              status: 'PENDING',
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: req.user.id,
            action: 'appointment.created',
            entity: 'Appointment',
            entityId: created.id,
            meta: { reference: created.reference, reminderConsent: data.reminderConsent },
          },
        });

        return created;
      });

      res.status(201).json({ appointment: formatAppointment(appointment) });
    } catch (error) {
      if (isOverlapError(error)) {
        throw conflict('That time was just taken. Please pick another slot.', 'SLOT_UNAVAILABLE');
      }
      throw error;
    }
  }),
);

appointmentsRouter.get(
  '/mine',
  requireAuth,
  wrap(async (req, res) => {
    const appointments = await prisma.appointment.findMany({
      where: { patientId: req.user.id },
      orderBy: { startsAt: 'desc' },
      include: {
        doctor: { include: { user: { select: { fullName: true } } } },
        service: true,
        reminders: { select: { status: true, scheduledFor: true, sentAt: true } },
      },
    });

    res.json({
      count: appointments.length,
      appointments: appointments.map((appointment) => ({
        ...formatAppointment(appointment),
        reminders: appointment.reminders,
      })),
    });
  }),
);

appointmentsRouter.get(
  '/doctor',
  requireRole('DOCTOR'),
  wrap(async (req, res) => {
    const doctor = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
    if (!doctor) throw notFound('Doctor profile not found.');

    const appointments = await prisma.appointment.findMany({
      where: { doctorId: doctor.id },
      orderBy: { startsAt: 'asc' },
      include: {
        patient: { select: { id: true, fullName: true, phone: true } },
        doctor: { include: { user: { select: { fullName: true } } } },
        service: true,
      },
    });

    res.json({
      count: appointments.length,
      appointments: appointments.map((appointment) => ({
        ...formatAppointment(appointment),
        patient: appointment.patient,
      })),
    });
  }),
);

appointmentsRouter.get(
  '/',
  requireRole('RECEPTION', 'ADMIN'),
  wrap(async (req, res) => {
    const doctorIdParam = req.query.doctorId && req.query.doctorId !== 'ALL' ? String(req.query.doctorId) : null;
    const doctorId = doctorIdParam ? z.string().uuid().parse(doctorIdParam) : null;

    const statusParam = req.query.status && req.query.status !== 'ALL' ? String(req.query.status) : null;
    const status = statusParam
      ? z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).parse(statusParam)
      : null;

    const appointments = await prisma.appointment.findMany({
      where: {
        ...(doctorId ? { doctorId } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { startsAt: 'asc' },
      include: {
        patient: { select: { id: true, fullName: true, phone: true } },
        doctor: { include: { user: { select: { fullName: true } } } },
        service: true,
        reminders: { select: { status: true, scheduledFor: true, sentAt: true } },
      },
    });

    res.json({
      count: appointments.length,
      appointments: appointments.map((appointment) => ({
        ...formatAppointment(appointment),
        patient: appointment.patient,
      })),
    });
  }),
);

const statusSchema = z.object({
  status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
});

const ALLOWED_STATUS_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED', 'NO_SHOW'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

function canTransitionAppointmentStatus(currentStatus, nextStatus) {
  return ALLOWED_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus) ?? false;
}

appointmentsRouter.patch(
  '/:id/status',
  requireRole('DOCTOR', 'RECEPTION', 'ADMIN'),
  wrap(async (req, res) => {
    const { status } = statusSchema.parse(req.body ?? {});
    const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });
    if (!appointment) throw notFound('Appointment not found.');

    if (req.user.role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
      if (!doctor || appointment.doctorId !== doctor.id) throw forbidden();
      if (!['COMPLETED', 'NO_SHOW'].includes(status)) {
        throw forbidden('Doctors may only mark assigned visits Completed or No Show.');
      }
    }

    if (!canTransitionAppointmentStatus(appointment.status, status)) {
      throw conflict(
        `Cannot change appointment status from ${appointment.status} to ${status}.`,
        'INVALID_STATUS_TRANSITION',
      );
    }
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.appointment.updateMany({
        where: {
          id: appointment.id,
          status: appointment.status,
        },
        data: { status },
      });

      if (changed.count !== 1) {
        throw conflict(
          'The appointment status changed. Please refresh and try again.',
          'APPOINTMENT_STATUS_CHANGED',
        );
      }

      const result = await tx.appointment.findUnique({
        where: { id: appointment.id },
        include: {
          patient: { select: { id: true, fullName: true, phone: true } },
          doctor: { include: { user: { select: { fullName: true } } } },
          service: true,
        },
      });

      if (!result) throw notFound('Appointment not found.');

      if (!ACTIVE_STATUSES.includes(status)) {
        await tx.reminder.updateMany({
          where: {
            appointmentId: result.id,
            status: 'PENDING',
          },
          data: {
            status: 'SKIPPED',
            error: `Appointment status changed to ${status}.`,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: `appointment.status.${status.toLowerCase()}`,
          entity: 'Appointment',
          entityId: result.id,
        },
      });

      return result;
    });

    res.json({ appointment: { ...formatAppointment(updated), patient: updated.patient } });
  }),
);

const rescheduleSchema = z.object({ startsAt: z.string().datetime({ offset: true }) });

appointmentsRouter.patch(
  '/:id/reschedule',
  requireRole('RECEPTION', 'ADMIN'),
  wrap(async (req, res) => {
    const { startsAt: rawStart } = rescheduleSchema.parse(req.body ?? {});
    const startsAt = new Date(rawStart);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
      throw badRequest('Choose a time in the future.');
    }

    const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });
    if (!appointment) throw notFound('Appointment not found.');
    if (!ACTIVE_STATUSES.includes(appointment.status)) {
      throw conflict(
        'Only pending or confirmed appointments can be rescheduled.',
        'NOT_RESCHEDULABLE',
      );
    }

    const availability = await availabilityFor({
      doctorId: appointment.doctorId,
      serviceId: appointment.serviceId,
      date: localDateString(startsAt),
      excludeAppointmentId: appointment.id,
    });

    const slot = availability.slots.find((entry) => new Date(entry.start).getTime() === startsAt.getTime());
    if (!slot) throw conflict('That slot is no longer available.', 'SLOT_UNAVAILABLE');

    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.appointment.updateMany({
        where: {
          id: appointment.id,
          status: { in: ACTIVE_STATUSES },
        },
        data: {
          startsAt,
          endsAt: new Date(slot.end),
          status: 'CONFIRMED',
        },
      });

      if (changed.count !== 1) {
        throw conflict(
          'The appointment is no longer active and cannot be rescheduled.',
          'NOT_RESCHEDULABLE',
        );
      }

      const result = await tx.appointment.findUnique({
        where: { id: appointment.id },
        include: {
          patient: { select: { id: true, fullName: true, phone: true } },
          doctor: { include: { user: { select: { fullName: true } } } },
          service: true,
        },
      });

      if (!result) throw notFound('Appointment not found.');

      await tx.reminder.updateMany({
        where: {
          appointmentId: result.id,
          status: 'PENDING',
        },
        data: {
          scheduledFor: new Date(startsAt.getTime() - REMINDER_LEAD_MS),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: 'appointment.rescheduled',
          entity: 'Appointment',
          entityId: result.id,
        },
      });

      return result;
    });

    res.json({ appointment: { ...formatAppointment(updated), patient: updated.patient } });
  }),
);

appointmentsRouter.patch(
  '/:id/cancel',
  requireAuth,
  wrap(async (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : null;
    const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });

    if (!appointment) throw notFound('Appointment not found.');
    const isOwner = appointment.patientId === req.user.id;
    const isStaff = ['RECEPTION', 'ADMIN'].includes(req.user.role);
    if (!isOwner && !isStaff) throw forbidden();

    if (!ACTIVE_STATUSES.includes(appointment.status)) {
      throw conflict('Only a pending or confirmed appointment can be cancelled.', 'NOT_CANCELLABLE');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.appointment.update({
        where: { id: appointment.id },
        data: { status: 'CANCELLED', cancellationReason: reason },
        include: {
          doctor: { include: { user: { select: { fullName: true } } } },
          service: true,
        },
      });
      await tx.reminder.updateMany({
        where: { appointmentId: appointment.id, status: 'PENDING' },
        data: { status: 'SKIPPED' },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: 'appointment.cancelled',
          entity: 'Appointment',
          entityId: appointment.id,
          meta: { reference: appointment.reference, reason },
        },
      });
      return result;
    });

    res.json({ appointment: formatAppointment(updated) });
  }),
);


const reminderUpdateSchema = z.object({
  reminderConsent: z.boolean().default(false),
  contactPhone: z.string().trim().max(30).nullable().optional(),
});

appointmentsRouter.patch(
  '/:id/reminder',
  requireAuth,
  wrap(async (req, res) => {
    const { reminderConsent: consent, contactPhone: phoneInput } =
      reminderUpdateSchema.parse(req.body ?? {});

    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
    });

    if (!appointment) throw notFound('Appointment not found.');
    if (appointment.patientId !== req.user.id) throw forbidden();

    if (!ACTIVE_STATUSES.includes(appointment.status)) {
      throw conflict('This appointment is no longer active.', 'APPOINTMENT_INACTIVE');
    }

    const phone = phoneInput ? normalizePhone(phoneInput) : appointment.contactPhone;

    if (consent && !phone) {
      throw badRequest('A valid phone number is required for WhatsApp reminders.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          reminderConsent: consent,
          contactPhone: phone,
        },
        include: {
          doctor: { include: { user: { select: { fullName: true } } } },
          service: true,
        },
      });

      if (consent) {
        const pending = await tx.reminder.findFirst({
          where: {
            appointmentId: appointment.id,
            status: 'PENDING',
          },
        });

        if (!pending) {
          await tx.reminder.create({
            data: {
              appointmentId: appointment.id,
              channel: 'whatsapp',
              scheduledFor: new Date(
                appointment.startsAt.getTime() - REMINDER_LEAD_MS,
              ),
              status: 'PENDING',
            },
          });
        }
      } else {
        await tx.reminder.updateMany({
          where: {
            appointmentId: appointment.id,
            status: 'PENDING',
          },
          data: { status: 'SKIPPED' },
        });
      }

      return result;
    });

    res.json({ appointment: formatAppointment(updated) });
  }),
);