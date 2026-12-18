import type {
  AppointmentRecord,
  PatientSummary,
  PureScheduleAppointment,
  PureScheduleDoctor,
  TreatmentService,
  UserRole,
} from '../types/clinic';

export const CLINIC_OPEN_MINUTES = 10 * 60; // 10:00
export const CLINIC_CLOSE_MINUTES = 21 * 60; // 21:00
export const SLOT_STEP_MINUTES = 30;

export function parseTimeToMinutes(time: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    throw new Error(`Invalid HH:MM time format: ${time}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Time out of range: ${time}`);
  }
  return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatTimeDisplay(time24: string, lang: 'en' | 'ar' = 'en'): string {
  const total = parseTimeToMinutes(time24);
  const hours24 = Math.floor(total / 60);
  const mins = total % 60;
  const period =
    lang === 'ar'
      ? hours24 >= 12
        ? 'م'
        : 'ص'
      : hours24 >= 12
        ? 'PM'
        : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function isValidE164Phone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

/** Matches backend libphonenumber-js behavior: international E.164 or Egyptian local mobile. */
export function isValidClinicPhone(phone: string): boolean {
  const compact = phone.trim().replace(/[\s()-]/g, '');
  if (!compact) return false;
  if (isValidE164Phone(compact)) return true;
  return /^(01[0125]\d{8}|201[0125]\d{8})$/.test(compact);
}

export function getDayOfWeekFromIsoDate(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date: ${isoDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dateObj = new Date(Date.UTC(year, month, day));
  return dateObj.getUTCDay();
}

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  displayLabel: string;
}

export interface AvailabilityInput {
  doctor: PureScheduleDoctor;
  serviceDurationMinutes: number;
  date: string; // YYYY-MM-DD
  existingAppointments: PureScheduleAppointment[];
  ignoreAppointmentId?: string;
  now?: Date;
}

export function computeAvailableSlots(input: AvailabilityInput): AvailableSlot[] {
  const {
    doctor,
    serviceDurationMinutes,
    date,
    existingAppointments,
    ignoreAppointmentId,
    now = new Date(),
  } = input;

  if (serviceDurationMinutes <= 0) {
    return [];
  }

  let dayOfWeek: number;
  try {
    dayOfWeek = getDayOfWeekFromIsoDate(date);
  } catch {
    return [];
  }

  const window = doctor.workingWindows.find((w) => w.dayOfWeek === dayOfWeek);
  if (!window) {
    return [];
  }

  const windowStart = Math.max(
    CLINIC_OPEN_MINUTES,
    parseTimeToMinutes(window.startTime),
  );
  const windowEnd = Math.min(
    CLINIC_CLOSE_MINUTES,
    parseTimeToMinutes(window.endTime),
  );

  if (windowEnd - windowStart < serviceDurationMinutes) {
    return [];
  }

  const activeBookings = existingAppointments
    .filter(
      (apt) =>
        apt.doctorId === doctor.id &&
        apt.date === date &&
        apt.status !== 'CANCELLED' &&
        apt.id !== ignoreAppointmentId,
    )
    .map((apt) => ({
      start: parseTimeToMinutes(apt.startTime),
      end: parseTimeToMinutes(apt.endTime),
    }));

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;

  if (date < todayIso) {
    return [];
  }

  const currentMinutesToday =
    date === todayIso ? now.getHours() * 60 + now.getMinutes() + 30 : -1;

  const slots: AvailableSlot[] = [];

  for (
    let start = windowStart;
    start + serviceDurationMinutes <= windowEnd;
    start += SLOT_STEP_MINUTES
  ) {
    if (start <= currentMinutesToday) {
      continue;
    }

    const end = start + serviceDurationMinutes;
    const hasOverlap = activeBookings.some(
      (booking) => start < booking.end && end > booking.start,
    );

    if (!hasOverlap) {
      const startTime = formatMinutesToTime(start);
      const endTime = formatMinutesToTime(end);
      slots.push({
        startTime,
        endTime,
        displayLabel: formatTimeDisplay(startTime),
      });
    }
  }

  return slots;
}

export function canRoleAccessEmr(role: UserRole): boolean {
  return role === 'DOCTOR';
}

export function canDoctorAccessPatient(
  doctorId: string,
  patient: PatientSummary,
  appointments: PureScheduleAppointment[],
): boolean {
  if (patient.authorizedDoctorIds.includes(doctorId)) {
    return true;
  }
  return appointments.some(
    (apt) =>
      apt.doctorId === doctorId &&
      apt.patientId === patient.id &&
      apt.status !== 'CANCELLED',
  );
}

export function maskPhoneForPrivacy(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 6) return trimmed;
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-3)}`;
}

export function formatEgp(amount: number, lang: 'en' | 'ar' = 'en'): string {
  const formatted = amount.toLocaleString('en-US');
  return lang === 'ar' ? `${formatted} ج.م` : `EGP ${formatted}`;
}

export function sortAppointmentsChronologically(
  appointments: AppointmentRecord[],
): AppointmentRecord[] {
  return [...appointments].sort((a, b) => {
    const dateDiff = a.localDate.localeCompare(b.localDate);
    if (dateDiff !== 0) return dateDiff;
    return parseTimeToMinutes(a.localTime) - parseTimeToMinutes(b.localTime);
  });
}

const POPULAR_TREATMENT_SLUGS: string[] = [
  'hollywood-smile',
  'whitening',
  'implants',
  'clear-aligners',
  'ortho-assessment',
  'fractional-laser',
  'skin-booster',
  'botox',
  'filler',
  'check-up',
];

/**
 * Picks a balanced, most-wanted subset of treatments spanning every available clinical sector
 * for compact home-page display while preserving the full list for the Treatments page.
 */
export function selectFeaturedTreatments(
  services: TreatmentService[],
  maxCount = 6,
): TreatmentService[] {
  if (services.length <= maxCount) return services;

  const rankScore = (slug: string): number => {
    const idx = POPULAR_TREATMENT_SLUGS.indexOf(slug);
    return idx === -1 ? 999 : idx;
  };

  const categoriesOrder: TreatmentService['category'][] = [
    'DENTAL',
    'ORTHODONTICS',
    'AESTHETICS',
  ];

  const byCategory = new Map<TreatmentService['category'], TreatmentService[]>();
  for (const cat of categoriesOrder) {
    byCategory.set(cat, []);
  }
  for (const srv of services) {
    const bucket = byCategory.get(srv.category) ?? [];
    bucket.push(srv);
    byCategory.set(srv.category, bucket);
  }
  for (const bucket of byCategory.values()) {
    bucket.sort((a, b) => rankScore(a.slug) - rankScore(b.slug));
  }

  const picked: TreatmentService[] = [];
  const pickedIds = new Set<string>();
  let round = 0;

  while (picked.length < maxCount) {
    let addedInRound = false;
    for (const cat of categoriesOrder) {
      if (picked.length >= maxCount) break;
      const bucket = byCategory.get(cat) ?? [];
      const candidate = bucket[round];
      if (candidate && !pickedIds.has(candidate.id)) {
        picked.push(candidate);
        pickedIds.add(candidate.id);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  if (picked.length < maxCount) {
    for (const srv of services) {
      if (picked.length >= maxCount) break;
      if (!pickedIds.has(srv.id)) {
        picked.push(srv);
        pickedIds.add(srv.id);
      }
    }
  }

  return picked;
}

export interface WhatsAppBookingMessageInput {
  clinicWhatsappPhone: string;
  lang: 'en' | 'ar';
  patientName: string;
  patientPhone: string;
  serviceName: string;
  doctorName?: string;
  date: string;
  timeLabel?: string;
  reference?: string;
  reminderConsent?: boolean;
}

export function buildWhatsAppBookingUrl(input: WhatsAppBookingMessageInput): string {
  const digits = input.clinicWhatsappPhone.replace(/[^\d]/g, '') || '201133829940';
  const isAr = input.lang === 'ar';

  const lines = isAr
    ? [
        'مرحباً عيادات فيولا، أود تأكيد حجز موعد:',
        input.reference ? `الرقم المرجعي: ${input.reference}` : null,
        `الاسم: ${input.patientName}`,
        `رقم الهاتف: ${input.patientPhone}`,
        `العلاج: ${input.serviceName}`,
        input.doctorName ? `الطبيب: ${input.doctorName}` : null,
        `التاريخ: ${input.date}`,
        input.timeLabel ? `الوقت: ${input.timeLabel}` : null,
        input.reminderConsent !== undefined
          ? `تذكيرات واتساب: ${input.reminderConsent ? 'مفعلة' : 'غير مفعلة'}`
          : null,
      ]
    : [
        'Hello Viola Clinics, I would like to confirm a reservation:',
        input.reference ? `Reference: ${input.reference}` : null,
        `Patient Name: ${input.patientName}`,
        `Phone: ${input.patientPhone}`,
        `Treatment: ${input.serviceName}`,
        input.doctorName ? `Specialist: ${input.doctorName}` : null,
        `Date: ${input.date}`,
        input.timeLabel ? `Time: ${input.timeLabel}` : null,
        input.reminderConsent !== undefined
          ? `WhatsApp Reminders: ${input.reminderConsent ? 'Yes' : 'No'}`
          : null,
      ];

  const text = lines.filter(Boolean).join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
