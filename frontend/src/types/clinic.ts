export type UserRole = 'PATIENT' | 'DOCTOR' | 'RECEPTION' | 'ADMIN';

export type ServiceCategory = 'DENTAL' | 'ORTHODONTICS' | 'AESTHETICS';

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type ReminderStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface UserAccount {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  preferredLanguage?: 'en' | 'ar';
}

export interface TreatmentService {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  category: ServiceCategory;
  durationMinutes: number;
  doctorIds: string[];
}

export interface DoctorScheduleSlot {
  weekday: number; // 0 = Sunday .. 6 = Saturday
  from: string;    // "HH:MM"
  to: string;      // "HH:MM"
}

export interface DoctorProfile {
  id: string;
  slug: string;
  name: string;
  title: string;
  specialty: string;
  focusEn: string | null;
  focusAr: string | null;
  bioEn: string | null;
  bioAr: string | null;
  photo: string | null;
  serviceCategories: ServiceCategory[];
  serviceIds: string[];
  schedule: DoctorScheduleSlot[];
}

export interface ClinicHoursDay {
  weekday: number; // 0 = Sunday .. 6 = Saturday
  closed: boolean;
  open: string | null;  // "HH:MM"
  close: string | null; // "HH:MM"
}

export interface ClinicHoursResponse {
  timeZone: string;
  hours: ClinicHoursDay[];
}

export interface AvailabilitySlot {
  start: string; // UTC ISO timestamp
  end: string;   // UTC ISO timestamp
  label: string; // Clinic-local "HH:MM"
  date: string;  // YYYY-MM-DD
}

export interface AvailabilityResponse {
  date: string;
  durationMinutes: number;
  slots: AvailabilitySlot[];
}

export interface AppointmentReminderSummary {
  status: ReminderStatus;
  scheduledFor: string;
  sentAt: string | null;
}

export interface AppointmentRecord {
  id: string;
  reference: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  localDate: string; // YYYY-MM-DD
  localTime: string; // HH:MM
  endTime: string;   // HH:MM
  reminderConsent: boolean;
  contactPhone: string | null;
  patientName?: string | null;
  followUpDate?: string | null;
  followUpNotes?: string | null;
  followUpReminderConsent?: boolean;
  patient?: {
    id: string;
    fullName: string;
    phone: string | null;
  };
  doctor?: {
    id: string;
    slug: string;
    title: string;
    name: string | null;
  };
  service?: {
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    category: ServiceCategory;
    durationMinutes: number;
  };
  reminders?: AppointmentReminderSummary[];
}

export interface PatientFollowUpRecord {
  id: string;
  appointmentId?: string | null;
  title: string;
  recommendedDate: string; // YYYY-MM-DD
  notes: string | null;
  doctorName?: string | null;
  reminderEnabled: boolean;
  status: 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
}

export interface AuthorizedEmrPatient {
  id: string;
  fullName: string;
  phone: string | null;
  email?: string | null;
}

export interface ClinicalRecordEntry {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentId: string | null;
  diagnosis: string;
  procedure: string;
  plan: string | null;
  aftercare: string | null;
  followUpDate?: string | null;
  recordedAt: string;
  doctor?: {
    id: string;
    title?: string;
    name?: string | null;
    user?: {
      fullName: string;
    };
  };
}

export interface StaffReminderRecord {
  id: string;
  appointmentId: string;
  channel: string;
  scheduledFor: string;
  status: ReminderStatus;
  sentAt: string | null;
  error: string | null;
  appointment?: {
    id: string;
    reference: string;
    status: AppointmentStatus;
    localDate?: string;
    localTime?: string;
    startsAt?: string;
    contactPhone: string | null;
    patientName?: string | null;
    patient?: {
      fullName: string;
      phone: string | null;
    };
    doctorName?: string | null;
    doctor?: {
      user?: {
        fullName: string;
      };
    };
    serviceNameEn?: string | null;
    serviceNameAr?: string | null;
    service?: {
      nameEn: string;
      nameAr: string;
    };
  };
}

// Keep pure-helper compatibility types for unit-tested scheduling utilities
export interface DoctorScheduleWindow {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface PureScheduleDoctor {
  id: string;
  workingWindows: DoctorScheduleWindow[];
}

export interface PureScheduleAppointment {
  id: string;
  patientId?: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
}

export interface PatientSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  authorizedDoctorIds: string[];
}
