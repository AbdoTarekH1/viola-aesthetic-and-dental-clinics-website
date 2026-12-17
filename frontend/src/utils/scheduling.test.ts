import { expect, test } from 'vitest';
import {
  canDoctorAccessPatient,
  canRoleAccessEmr,
  computeAvailableSlots,
  formatEgp,
  formatTimeDisplay,
  isValidClinicPhone,
  isValidE164Phone,
} from './scheduling';
import { buildApiUrl, parseApiErrorPayload } from '../services/apiClient';
import type {
  PatientSummary,
  PureScheduleAppointment,
  PureScheduleDoctor,
} from '../types/clinic';

const sampleDoctor: PureScheduleDoctor = {
  id: 'doc-1',
  workingWindows: [
    { dayOfWeek: 6, startTime: '10:00', endTime: '14:00' }, // Saturday
    { dayOfWeek: 1, startTime: '10:00', endTime: '16:00' }, // Monday
  ],
};

const existingAppointments: Array<PureScheduleAppointment & { patientId: string }> = [
  {
    id: 'apt-1',
    patientId: 'pat-1',
    doctorId: 'doc-1',
    date: '2026-12-19', // Saturday
    startTime: '11:00',
    endTime: '12:00',
    status: 'CONFIRMED',
  },
  {
    id: 'apt-2',
    patientId: 'pat-2',
    doctorId: 'doc-1',
    date: '2026-12-19', // Saturday
    startTime: '12:30',
    endTime: '13:30',
    status: 'CANCELLED',
  },
];

test('isValidE164Phone and isValidClinicPhone validate international & Egyptian phone formats', () => {
  expect(isValidE164Phone('+201012345678')).toBe(true);
  expect(isValidE164Phone('+14155552671')).toBe(true);
  expect(isValidE164Phone('01012345678')).toBe(false);
  expect(isValidE164Phone('+01012345678')).toBe(false);
  expect(isValidE164Phone('')).toBe(false);

  expect(isValidClinicPhone('+201133829940')).toBe(true);
  expect(isValidClinicPhone('01133829940')).toBe(true);
  expect(isValidClinicPhone('011 3382 9940')).toBe(true);
  expect(isValidClinicPhone('12345')).toBe(false);
});

test('computeAvailableSlots excludes non-working days and past dates', () => {
  const fixedNow = new Date('2026-12-15T09:00:00Z');
  expect(
    computeAvailableSlots({
      doctor: sampleDoctor,
      serviceDurationMinutes: 60,
      date: '2026-12-20',
      existingAppointments,
      now: fixedNow,
    }),
  ).toEqual([]);

  expect(
    computeAvailableSlots({
      doctor: sampleDoctor,
      serviceDurationMinutes: 60,
      date: '2026-12-14',
      existingAppointments,
      now: fixedNow,
    }),
  ).toEqual([]);
});

test('computeAvailableSlots prevents overlaps with active bookings but ignores cancelled ones', () => {
  const fixedNow = new Date('2026-12-15T09:00:00Z');
  const slots = computeAvailableSlots({
    doctor: sampleDoctor,
    serviceDurationMinutes: 60,
    date: '2026-12-19',
    existingAppointments,
    now: fixedNow,
  });

  expect(slots.map((s) => s.startTime)).toEqual(['10:00', '12:00', '12:30', '13:00']);
});

test('role and patient-level EMR authorization rules enforce strict boundaries', () => {
  expect(canRoleAccessEmr('DOCTOR')).toBe(true);
  expect(canRoleAccessEmr('RECEPTION')).toBe(false);
  expect(canRoleAccessEmr('ADMIN')).toBe(false);
  expect(canRoleAccessEmr('PATIENT')).toBe(false);

  const patient: PatientSummary = {
    id: 'pat-1',
    name: 'Salma Hassan',
    email: 'salma@example.com',
    phone: '+201012345678',
    dateOfBirth: '1995-04-12',
    authorizedDoctorIds: ['doc-1'],
  };

  expect(canDoctorAccessPatient('doc-1', patient, existingAppointments)).toBe(true);
  expect(canDoctorAccessPatient('doc-99', patient, existingAppointments)).toBe(false);
});

test('formatTimeDisplay and formatEgp support both English (en) and Arabic (ar)', () => {
  expect(formatTimeDisplay('11:00', 'en')).toBe('11:00 AM');
  expect(formatTimeDisplay('14:30', 'en')).toBe('2:30 PM');
  expect(formatTimeDisplay('11:00', 'ar')).toBe('11:00 ص');
  expect(formatTimeDisplay('14:30', 'ar')).toBe('2:30 م');
  expect(formatEgp(7500, 'en')).toBe('EGP 7,500');
  expect(formatEgp(7500, 'ar')).toBe('7,500 ج.م');
});

test('parseApiErrorPayload preserves backend error message, status, and code', () => {
  const parsed = parseApiErrorPayload(
    { error: { message: 'That slot is no longer available.', code: 'SLOT_UNAVAILABLE' } },
    409,
  );
  expect(parsed.message).toBe('That slot is no longer available.');
  expect(parsed.status).toBe(409);
  expect(parsed.code).toBe('SLOT_UNAVAILABLE');
});

test('buildApiUrl uses a configured API origin and defaults to the same-origin /api path', () => {
  expect(buildApiUrl('/services', '')).toBe('/api/services');
  expect(buildApiUrl('/services', 'not a url')).toBe('/api/services');
  expect(buildApiUrl('/services', 'https://api.violaclinics.com/')).toBe(
    'https://api.violaclinics.com/api/services',
  );
  expect(buildApiUrl('/services', 'https://api.violaclinics.com/api')).toBe(
    'https://api.violaclinics.com/api/services',
  );
});
