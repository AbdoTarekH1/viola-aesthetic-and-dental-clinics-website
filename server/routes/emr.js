import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, forbidden, notFound, wrap } from '../lib/http.js';
import { requireRole } from '../middleware/auth.js';

export const emrRouter = Router();

// Clinical records are doctor-only. Reception and admin never read them.
emrRouter.use(requireRole('DOCTOR'));

async function getDoctorAndVerifyPatient(userId, patientId) {
  const doctor = await prisma.doctor.findUnique({ where: { userId } });
  if (!doctor) throw notFound('Doctor profile not found.');

  const relationship = await prisma.appointment.findFirst({
    where: { doctorId: doctor.id, patientId, status: { not: 'CANCELLED' } },
    select: { id: true },
  });
  if (!relationship) throw forbidden('You are not authorized to access this patient record.');

  return doctor;
}

emrRouter.get(
  '/patients',
  wrap(async (req, res) => {
    const doctor = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
    if (!doctor) throw notFound('Doctor profile not found.');

    const patients = await prisma.user.findMany({
      where: {
        appointments: { some: { doctorId: doctor.id, status: { not: 'CANCELLED' } } },
      },
      select: { id: true, fullName: true, phone: true, email: true },
    });

    res.json({ patients });
  }),
);

emrRouter.get(
  '/patients/:patientId',
  wrap(async (req, res) => {
    const patientId = z.string().uuid().parse(req.params.patientId);
    await getDoctorAndVerifyPatient(req.user.id, patientId);

    const records = await prisma.clinicalRecord.findMany({
      where: { patientId },
      orderBy: { recordedAt: 'desc' },
      include: { doctor: { include: { user: { select: { fullName: true } } } } },
    });

    res.json({ records });
  }),
);

const createEmrSchema = z.object({
  patientId: z.string().uuid(),
  appointmentId: z.string().uuid().optional(),
  diagnosis: z.string().trim().min(2).max(2000),
  procedure: z.string().trim().min(2).max(2000),
  plan: z.string().trim().max(2000).optional(),
  aftercare: z.string().trim().max(2000).optional(),
});

emrRouter.post(
  '/',
  wrap(async (req, res) => {
    const data = createEmrSchema.parse(req.body ?? {});
    const doctor = await getDoctorAndVerifyPatient(req.user.id, data.patientId);

    const record = await prisma.$transaction(async (tx) => {
      if (data.appointmentId) {
        const appointment = await tx.appointment.findFirst({
          where: {
            id: data.appointmentId,
            doctorId: doctor.id,
            patientId: data.patientId,
          },
          select: {
            id: true,
            status: true,
          },
        });

        if (!appointment) {
          throw badRequest('That appointment does not belong to this patient.');
        }

        if (['CANCELLED', 'NO_SHOW'].includes(appointment.status)) {
          throw conflict(
            'A clinical record cannot be attached to a cancelled or no-show appointment.',
            'APPOINTMENT_INACTIVE',
          );
        }

        if (appointment.status !== 'COMPLETED') {
          throw conflict(
            'The appointment must be completed before creating its clinical record.',
            'APPOINTMENT_NOT_COMPLETED',
          );
        }
      }

      const created = await tx.clinicalRecord.create({
        data: {
          patientId: data.patientId,
          doctorId: doctor.id,
          appointmentId: data.appointmentId ?? null,
          diagnosis: data.diagnosis,
          procedure: data.procedure,
          plan: data.plan ?? null,
          aftercare: data.aftercare ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: 'emr.created',
          entity: 'ClinicalRecord',
          entityId: created.id,
        },
      });

      return created;
    });

    res.status(201).json({ record });
  }),
);