import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { wrap } from '../lib/http.js';
import { localDateString, minutesToClock } from '../lib/time.js';

export const catalogRouter = Router();

const CATEGORIES = new Set(['DENTAL', 'ORTHODONTICS', 'AESTHETICS']);

catalogRouter.get(
  '/services',
  wrap(async (req, res) => {
    const categoryParam = String(req.query.category ?? '').toUpperCase();
    const category = CATEGORIES.has(categoryParam) ? categoryParam : undefined;
    const search = String(req.query.q ?? '').trim();

    const services = await prisma.service.findMany({
      where: {
        active: true,
        ...(category ? { category } : {}),
        ...(search
          ? {
              OR: [
                { nameEn: { contains: search, mode: 'insensitive' } },
                { nameAr: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      select: {
        id: true,
        slug: true,
        nameEn: true,
        nameAr: true,
        descriptionEn: true,
        descriptionAr: true,
        category: true,
        durationMinutes: true,
        doctors: { select: { doctor: { select: { id: true, slug: true } } } },
      },
    });

    res.json({
      count: services.length,
      services: services.map(({ doctors, ...service }) => ({
        ...service,
        doctorIds: doctors.map((entry) => entry.doctor.id),
      })),
    });
  }),
);

catalogRouter.get(
  '/doctors',
  wrap(async (req, res) => {
    const serviceId = req.query.serviceId ? String(req.query.serviceId) : undefined;

    const doctors = await prisma.doctor.findMany({
      where: { active: true, ...(serviceId ? { services: { some: { serviceId } } } : {}) },
      orderBy: [{ sortOrder: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        specialty: true,
        focusEn: true,
        focusAr: true,
        bioEn: true,
        bioAr: true,
        photo: true,
        user: { select: { fullName: true } },
        services: { select: { service: { select: { id: true, slug: true, category: true } } } },
        schedules: { select: { weekday: true, startMinute: true, endMinute: true } },
      },
    });

    res.json({
      count: doctors.length,
      doctors: doctors.map((doctor) => ({
        id: doctor.id,
        slug: doctor.slug,
        name: doctor.user.fullName,
        title: doctor.title,
        specialty: doctor.specialty,
        focusEn: doctor.focusEn,
        focusAr: doctor.focusAr,
        bioEn: doctor.bioEn,
        bioAr: doctor.bioAr,
        photo: doctor.photo,
        serviceCategories: [...new Set(doctor.services.map((entry) => entry.service.category))],
        serviceIds: doctor.services.map((entry) => entry.service.id),
        schedule: doctor.schedules
          .slice()
          .sort((a, b) => a.weekday - b.weekday)
          .map((shift) => ({
            weekday: shift.weekday,
            from: minutesToClock(shift.startMinute),
            to: minutesToClock(shift.endMinute),
          })),
      })),
    });
  }),
);

catalogRouter.get(
  '/clinic-hours',
  wrap(async (_req, res) => {
    const hours = await prisma.clinicHours.findMany({ orderBy: { weekday: 'asc' } });
    res.json({
      timeZone: 'Africa/Cairo',
      hours: hours.map((row) => ({
        weekday: row.weekday,
        closed: row.closed,
        open: row.closed ? null : minutesToClock(row.openMinute),
        close: row.closed ? null : minutesToClock(row.closeMinute),
      })),
    });
  }),
);

export { localDateString };
