import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../server/app.js';
import { prisma } from '../server/lib/prisma.js';
import { weekdayOf } from '../server/lib/time.js';

const AGENT_EMAIL = `test.patient.${Date.now()}@example.com`;
const AGENT_PASSWORD = 'Testing123!';

function openDate(offsetDays = 45) {
  let date = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  for (let attempt = 0; attempt < 7; attempt += 1) {
    const iso = date.toISOString().slice(0, 10);
    if (weekdayOf(iso) !== 5) return iso; // Friday closed
    date = new Date(date.getTime() + 24 * 60 * 60 * 1000);
  }
  throw new Error('Could not find an open day');
}

let agent;
let doctorId;
let serviceId;

beforeAll(async () => {
  const doctors = await request(app).get('/api/doctors');
  doctorId = doctors.body.doctors.find((doctor) => doctor.slug === 'youmna-al-khawaga').id;

  const services = await request(app).get('/api/services?category=AESTHETICS');
  serviceId = services.body.services.find((service) => service.slug === 'skin-assessment').id;

  agent = request.agent(app);
  await agent
    .post('/api/auth/register')
    .send({ fullName: 'Test Patient', email: AGENT_EMAIL, password: AGENT_PASSWORD, phone: '01015550123' })
    .expect(201);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.patient.' } } });
  await prisma.$disconnect();
});

describe('catalog', () => {
  it('returns every doctor with their categories', async () => {
    const response = await request(app).get('/api/doctors').expect(200);
    expect(response.body.count).toBe(6);
    const aesthetic = response.body.doctors.filter((doctor) => doctor.serviceCategories.includes('AESTHETICS'));
    expect(aesthetic.length).toBe(2);
  });

  it('keeps every treatment bookable by at least one doctor', async () => {
    const response = await request(app).get('/api/services').expect(200);
    const unbookable = response.body.services.filter((service) => service.doctorIds.length === 0);
    expect(unbookable.map((service) => service.slug)).toEqual([]);
  });

  it('filters treatments by category', async () => {
    const response = await request(app).get('/api/services?category=ORTHODONTICS').expect(200);
    expect(response.body.services.length).toBeGreaterThan(0);
    expect(response.body.services.every((service) => service.category === 'ORTHODONTICS')).toBe(true);
  });

  it('closes on Friday and opens at 14:30 on Saturday', async () => {
    const response = await request(app).get('/api/clinic-hours').expect(200);
    const friday = response.body.hours.find((row) => row.weekday === 5);
    const saturday = response.body.hours.find((row) => row.weekday === 6);
    expect(friday.closed).toBe(true);
    expect(saturday.open).toBe('14:30');
    expect(saturday.close).toBe('22:30');
  });
});

describe('availability', () => {
  it('returns no slots on a Friday', async () => {
    let friday = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000);
    while (weekdayOf(friday.toISOString().slice(0, 10)) !== 5) {
      friday = new Date(friday.getTime() + 24 * 60 * 60 * 1000);
    }

    const response = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId, serviceId, date: friday.toISOString().slice(0, 10) })
      .expect(200);

    expect(response.body.slots).toHaveLength(0);
  });

  it('rejects a doctor who does not provide the treatment', async () => {
    const alaa = await prisma.doctor.findUnique({ where: { slug: 'alaa-al-khawaga' } });
    const response = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId: alaa.id, serviceId, date: openDate() })
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('booking', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const response = await request(app)
      .post('/api/appointments')
      .send({ doctorId, serviceId, startsAt: new Date(Date.now() + 86_400_000).toISOString(), contactPhone: '01015550123' })
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects an invalid phone number with 400', async () => {
    const date = openDate(46);
    const slots = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId, serviceId, date })
      .expect(200);

    const response = await agent
      .post('/api/appointments')
      .send({
        doctorId,
        serviceId,
        startsAt: slots.body.slots[0].start,
        contactPhone: '12345',
        reminderConsent: false,
      })
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('creates an appointment with a reference and a queued reminder', async () => {
    const date = openDate(47);
    const slots = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId, serviceId, date })
      .expect(200);

    const response = await agent
      .post('/api/appointments')
      .send({
        doctorId,
        serviceId,
        startsAt: slots.body.slots[1].start,
        contactPhone: '011 152 999 25',
        reminderConsent: true,
      })
      .expect(201);

    expect(response.body.appointment.reference).toMatch(/^VC-[0-9A-F]{8}$/);
    expect(response.body.appointment.status).toBe('PENDING');
    expect(response.body.appointment.contactPhone).toBe('+201115299925');

    const reminder = await prisma.reminder.findFirst({
      where: { appointmentId: response.body.appointment.id },
    });
    expect(reminder.status).toBe('PENDING');
  });

  it('returns 409 when the same slot is requested twice', async () => {
    const date = openDate(48);
    const slots = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId, serviceId, date })
      .expect(200);

    const payload = {
      doctorId,
      serviceId,
      startsAt: slots.body.slots[2].start,
      contactPhone: '01015550123',
      reminderConsent: false,
    };

    await agent.post('/api/appointments').send(payload).expect(201);
    const second = await agent.post('/api/appointments').send(payload).expect(409);
    expect(second.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  it('lets exactly one of two simultaneous requests win the same slot', async () => {
    const date = openDate(49);
    const slots = await request(app)
      .get('/api/appointments/availability')
      .query({ doctorId, serviceId, date })
      .expect(200);

    const payload = {
      doctorId,
      serviceId,
      startsAt: slots.body.slots[3].start,
      contactPhone: '01015550123',
      reminderConsent: false,
    };

    const other = request.agent(app);
    await other
      .post('/api/auth/register')
      .send({
        fullName: 'Test Racer',
        email: `test.patient.race.${Date.now()}@example.com`,
        password: AGENT_PASSWORD,
        phone: '01015550123',
      })
      .expect(201);

    const [first, second] = await Promise.all([
      agent.post('/api/appointments').send(payload),
      other.post('/api/appointments').send(payload),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const stored = await prisma.appointment.count({
      where: { doctorId, startsAt: new Date(payload.startsAt), status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    expect(stored).toBe(1);
  });

  it('cancels an appointment and skips its reminder', async () => {
    const mine = await agent.get('/api/appointments/mine').expect(200);
    const target = mine.body.appointments.find((appointment) => appointment.status === 'PENDING');

    const response = await agent
      .patch(`/api/appointments/${target.id}/cancel`)
      .send({ reason: 'Test cancellation' })
      .expect(200);

    expect(response.body.appointment.status).toBe('CANCELLED');

    const reminders = await prisma.reminder.findMany({ where: { appointmentId: target.id } });
    expect(reminders.every((reminder) => reminder.status === 'SKIPPED')).toBe(true);
  });

  it('refuses the cron sweep without the shared secret', async () => {
    await request(app).post('/api/cron/reminders').expect(403);
  });

  it('runs the reminder sweep with the shared secret', async () => {
    const secret = process.env.CRON_SECRET;
    const response = await request(app)
      .post('/api/cron/reminders')
      .set('Authorization', `Bearer ${secret}`)
      .expect(200);

    expect(response.body.mode).toBe('dry-run');
    expect(response.body).toHaveProperty('sent');
  });
});
