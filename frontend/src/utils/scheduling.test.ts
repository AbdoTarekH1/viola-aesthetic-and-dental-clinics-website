import { expect, test } from 'vitest';
import {
  buildWhatsAppBookingUrl,
  canDoctorAccessPatient,
  canRoleAccessEmr,
  computeAvailableSlots,
  formatEgp,
  formatTimeDisplay,
  isValidClinicPhone,
  isValidE164Phone,
  selectFeaturedTreatments,
} from './scheduling';
import { buildApiUrl, parseApiErrorPayload } from '../services/apiClient';
import type {
  PatientSummary,
  PureScheduleAppointment,
  PureScheduleDoctor,
  TreatmentService,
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

test('buildApiUrl ignores reserved placeholder hosts and keeps valid API origins', () => {
  expect(buildApiUrl('/services', '')).toBe('/api/services');
  expect(buildApiUrl('/services', 'not a url')).toBe('/api/services');
  expect(buildApiUrl('/services', 'https://api.example.test/')).toBe('/api/services');
  expect(buildApiUrl('/services', 'https://base.invalid')).toBe('/api/services');
  expect(buildApiUrl('/services', 'https://api.violaclinics.com/')).toBe(
    'https://api.violaclinics.com/api/services',
  );
  expect(buildApiUrl('/services', 'https://api.violaclinics.com/api')).toBe(
    'https://api.violaclinics.com/api/services',
  );
});

test('selectFeaturedTreatments picks balanced treatments across all sectors within limit', () => {
  const sampleServices: TreatmentService[] = [
    { id: '1', slug: 'check-up', nameEn: 'Check-up', nameAr: 'فحص', descriptionEn: null, descriptionAr: null, category: 'DENTAL', durationMinutes: 30, doctorIds: [] },
    { id: '2', slug: 'hollywood-smile', nameEn: 'Hollywood Smile', nameAr: 'ابتسامة هوليود', descriptionEn: null, descriptionAr: null, category: 'DENTAL', durationMinutes: 60, doctorIds: [] },
    { id: '3', slug: 'whitening', nameEn: 'Whitening', nameAr: 'تبييض', descriptionEn: null, descriptionAr: null, category: 'DENTAL', durationMinutes: 45, doctorIds: [] },
    { id: '4', slug: 'implants', nameEn: 'Implants', nameAr: 'زراعة', descriptionEn: null, descriptionAr: null, category: 'DENTAL', durationMinutes: 60, doctorIds: [] },
    { id: '5', slug: 'clear-aligners', nameEn: 'Clear Aligners', nameAr: 'تقويم شفاف', descriptionEn: null, descriptionAr: null, category: 'ORTHODONTICS', durationMinutes: 45, doctorIds: [] },
    { id: '6', slug: 'braces-adjustment', nameEn: 'Braces', nameAr: 'تقويم معدني', descriptionEn: null, descriptionAr: null, category: 'ORTHODONTICS', durationMinutes: 30, doctorIds: [] },
    { id: '7', slug: 'fractional-laser', nameEn: 'Fractional Laser', nameAr: 'فراكشنال ليزر', descriptionEn: null, descriptionAr: null, category: 'AESTHETICS', durationMinutes: 45, doctorIds: [] },
    { id: '8', slug: 'skin-booster', nameEn: 'Skin Booster', nameAr: 'نضارة البشرة', descriptionEn: null, descriptionAr: null, category: 'AESTHETICS', durationMinutes: 30, doctorIds: [] },
  ];

  const featured = selectFeaturedTreatments(sampleServices, 6);
  expect(featured).toHaveLength(6);
  const categories = new Set(featured.map((s) => s.category));
  expect(categories.has('DENTAL')).toBe(true);
  expect(categories.has('ORTHODONTICS')).toBe(true);
  expect(categories.has('AESTHETICS')).toBe(true);
  expect(featured.some((s) => s.slug === 'hollywood-smile')).toBe(true);
  expect(featured.some((s) => s.slug === 'clear-aligners')).toBe(true);
  expect(featured.some((s) => s.slug === 'fractional-laser')).toBe(true);
});

test('buildWhatsAppBookingUrl generates encoded clinic WhatsApp message links in EN and AR', () => {
  const enUrl = buildWhatsAppBookingUrl({
    clinicWhatsappPhone: '+201133829940',
    lang: 'en',
    patientName: 'Salma Hassan',
    patientPhone: '01012345678',
    serviceName: 'Teeth Whitening',
    doctorName: 'Dr. Khaled Mourad',
    date: '2026-12-20',
    timeLabel: '11:00 AM',
    reminderConsent: true,
  });
  expect(enUrl.startsWith('https://wa.me/201133829940?text=')).toBe(true);
  const decodedEn = decodeURIComponent(enUrl.split('?text=')[1]);
  expect(decodedEn).toContain('Salma Hassan');
  expect(decodedEn).toContain('01012345678');
  expect(decodedEn).toContain('Teeth Whitening');

  const arUrl = buildWhatsAppBookingUrl({
    clinicWhatsappPhone: '+201133829940',
    lang: 'ar',
    patientName: 'سلمى حسن',
    patientPhone: '01012345678',
    serviceName: 'تبييض الأسنان',
    date: '2026-12-20',
  });
  const decodedAr = decodeURIComponent(arUrl.split('?text=')[1]);
  expect(decodedAr).toContain('سلمى حسن');
  expect(decodedAr).toContain('تبييض الأسنان');
});
