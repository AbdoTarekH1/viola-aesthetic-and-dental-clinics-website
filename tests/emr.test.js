import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../server/app.js';
import { prisma } from '../server/lib/prisma.js';

const PATIENT_EMAIL = `test.emr.patient.${Date.now()}@example.com`;
const PATIENT_PASSWORD = 'Testing123!';

let doctorAgent;
let patientId;
let doctorId;
let otherDoctorId;
let serviceId;
let fixtureSequence = 0;

async function createAppointmentFixture({ status, assignedDoctorId = doctorId } = {}) {
  const startsAt = new Date(
    Date.now() - 365 * 24 * 60 * 60 * 1000 + fixtureSequence++ * 60 * 60 * 1000,
  );

  return prisma.appointment.create({
    data: {
      reference: `TEST-EMR-${randomUUID()}`,
      patientId,
      doctorId: assignedDoctorId,
      serviceId,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
      status,
      contactPhone: '+201015550123',
    },
  });
}

function emrPayload(appointmentId) {
  return {
    patientId,
    appointmentId,
    diagnosis: 'Routine clinical assessment',
    procedure: 'Clinical examination completed',
    plan: 'Follow the recommended care plan',
    aftercare: 'Follow the provided aftercare instructions',
  };
}

beforeAll(async () => {
  const doctor = await prisma.doctor.findUnique({
    where: { slug: 'youmna-al-khawaga' },
    select: { id: true },
  });
  const otherDoctor = await prisma.doctor.findUnique({
    where: { slug: 'logyen-al-khawaga' },
    select: { id: true },
  });
  const service = await prisma.service.findUnique({
    where: { slug: 'skin-assessment' },
    select: { id: true },
  });

  if (!doctor || !otherDoctor || !service) {
    throw new Error('EMR test fixtures are missing. Run the Prisma seed before the test suite.');
  }

  doctorId = doctor.id;
  otherDoctorId = otherDoctor.id;
  serviceId = service.id;

  const registration = await request(app)
    .post('/api/auth/register')
    .send({
      fullName: 'EMR Test Patient',
      email: PATIENT_EMAIL,
      password: PATIENT_PASSWORD,
      phone: '01015550123',
    })
    .expect(201);

  patientId = registration.body.user.id;

  doctorAgent = request.agent(app);
  await doctorAgent
    .post('/api/auth/login')
    .send({
      email: 'youmna.alkhawaga@violaclinics.eg',
      password: 'ViolaStaff2026!',
    })
    .expect(200);

  // The doctor must already have a non-cancelled relationship with this patient.
  await createAppointmentFixture({ status: 'COMPLETED' });
});

afterAll(async () => {
  if (patientId) {
    await prisma.user.delete({ where: { id: patientId } }).catch((error) => {
      if (error?.code !== 'P2025') throw error;
    });
  }
  await prisma.$disconnect();
});

describe('EMR appointment authorization', () => {
  it('rejects creating an EMR record for a CANCELLED appointment', async () => {
    const appointment = await createAppointmentFixture({ status: 'CANCELLED' });

    const response = await doctorAgent
      .post('/api/emr')
      .send(emrPayload(appointment.id))
      .expect(409);

    expect(response.body.error.code).toBe('APPOINTMENT_INACTIVE');
  });

  it('rejects creating an EMR record for a NO_SHOW appointment', async () => {
    const appointment = await createAppointmentFixture({ status: 'NO_SHOW' });

    const response = await doctorAgent
      .post('/api/emr')
      .send(emrPayload(appointment.id))
      .expect(409);

    expect(response.body.error.code).toBe('APPOINTMENT_INACTIVE');
  });

  it('allows creating an EMR record for an authorized COMPLETED appointment', async () => {
    const appointment = await createAppointmentFixture({ status: 'COMPLETED' });

    const response = await doctorAgent
      .post('/api/emr')
      .send(emrPayload(appointment.id))
      .expect(201);

    expect(response.body.record.patientId).toBe(patientId);
    expect(response.body.record.doctorId).toBe(doctorId);
    expect(response.body.record.appointmentId).toBe(appointment.id);
  });

  it('rejects attaching a clinical record to another doctorâ€™s appointment', async () => {
    const appointment = await createAppointmentFixture({
      status: 'COMPLETED',
      assignedDoctorId: otherDoctorId,
    });

    const response = await doctorAgent
      .post('/api/emr')
      .send(emrPayload(appointment.id))
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
  });
});