import { prisma } from './prisma.js';
import { badRequest, notFound } from './http.js';
import { localDateString, localToUtc, clockLabel, weekdayOf } from './time.js';
import { BOOKING_LEAD_MINUTES } from '../env.js';

export const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED'];

/**
 * Availability is derived, never stored:
 *   clinic opening hours ∩ doctor's shift − active appointments, stepped by the
 *   duration of the requested service, with a lead time so nobody books "now".
 */
export async function availabilityFor({ doctorId, serviceId, date, now = new Date(), excludeAppointmentId = null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
    throw badRequest('Date must be in YYYY-MM-DD format.');
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service || !service.active) throw notFound('That treatment is not available.');

  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    select: { id: true, active: true, services: { where: { serviceId }, select: { serviceId: true } } },
  });
  if (!doctor || !doctor.active) throw notFound('That doctor is not available.');
  if (doctor.services.length === 0) throw badRequest('This doctor does not provide the selected treatment.');

  const weekday = weekdayOf(date);
  const [clinic, shifts] = await Promise.all([
    prisma.clinicHours.findUnique({ where: { weekday } }),
    prisma.doctorSchedule.findMany({ where: { doctorId, weekday }, orderBy: { startMinute: 'asc' } }),
  ]);

  if (!clinic || clinic.closed || shifts.length === 0) return { date, durationMinutes: service.durationMinutes, slots: [] };

  const dayStart = localToUtc(date, 0);
  const dayEnd = localToUtc(date, 24 * 60);
  const booked = await prisma.appointment.findMany({
    where: {
      doctorId,
      status: { in: ACTIVE_STATUSES },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    },
    select: { startsAt: true, endsAt: true },
  });

  const earliest = now.getTime() + BOOKING_LEAD_MINUTES * 60_000;
  const slotMs = service.durationMinutes * 60_000;
  const slots = [];

  for (const shift of shifts) {
    const from = Math.max(shift.startMinute, clinic.openMinute);
    const until = Math.min(shift.endMinute, clinic.closeMinute);

    for (let minute = from; minute + service.durationMinutes <= until; minute += service.durationMinutes) {
      const start = localToUtc(date, minute);
      const end = new Date(start.getTime() + slotMs);

      if (start.getTime() < earliest) continue;
      const overlaps = booked.some((appointment) => start < appointment.endsAt && end > appointment.startsAt);
      if (overlaps) continue;

      slots.push({ start: start.toISOString(), end: end.toISOString(), label: clockLabel(start), date });
    }
  }

  return { date, durationMinutes: service.durationMinutes, slots };
}

export function formatAppointment(appointment) {
  return {
    id: appointment.id,
    reference: appointment.reference,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    localDate: localDateString(appointment.startsAt),
    localTime: clockLabel(appointment.startsAt),
    endTime: clockLabel(appointment.endsAt),
    reminderConsent: appointment.reminderConsent,
    contactPhone: appointment.contactPhone,
    doctor: appointment.doctor
      ? {
          id: appointment.doctor.id,
          slug: appointment.doctor.slug,
          title: appointment.doctor.title,
          name: appointment.doctor.user?.fullName ?? null,
        }
      : undefined,
    service: appointment.service
      ? {
          id: appointment.service.id,
          slug: appointment.service.slug,
          nameEn: appointment.service.nameEn,
          nameAr: appointment.service.nameAr,
          category: appointment.service.category,
          durationMinutes: appointment.service.durationMinutes,
        }
      : undefined,
  };
}
