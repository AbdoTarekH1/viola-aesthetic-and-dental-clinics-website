import type {
  AppointmentRecord,
  AppointmentStatus,
  AuthorizedEmrPatient,
  AvailabilityResponse,
  ClinicHoursResponse,
  ClinicalRecordEntry,
  DoctorProfile,
  StaffReminderRecord,
  TreatmentService,
  UserAccount,
} from '../types/clinic';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiErrorPayload {
  error?: {
    message?: string;
    code?: string;
  };
}

function isReservedPlaceholderHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'base.invalid' ||
    lower.endsWith('.invalid') ||
    lower.endsWith('.test')
  );
}

function getApiBaseUrl(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim()
      : '';
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (isReservedPlaceholderHost(parsed.hostname)) {
      return '';
    }
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function buildApiUrl(path: string, overrideBaseUrl?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let base = getApiBaseUrl();
  if (overrideBaseUrl !== undefined) {
    const trimmed = overrideBaseUrl.trim();
    if (!trimmed) {
      base = '';
    } else {
      try {
        const parsed = new URL(trimmed);
        base = isReservedPlaceholderHost(parsed.hostname)
          ? ''
          : trimmed.replace(/\/+$/, '');
      } catch {
        base = '';
      }
    }
  }
  if (!base) {
    return `/api${normalizedPath}`;
  }
  return base.endsWith('/api')
    ? `${base}${normalizedPath}`
    : `${base}/api${normalizedPath}`;
}

export function parseApiErrorPayload(
  payload: unknown,
  status: number,
  fallbackMessage = 'The request could not be completed.',
): ApiError {
  if (payload && typeof payload === 'object' && 'error' in payload) {
    const errObj = (payload as ApiErrorPayload).error;
    if (errObj && typeof errObj.message === 'string' && errObj.message.trim()) {
      return new ApiError(errObj.message, status, errObj.code);
    }
  }
  return new ApiError(fallbackMessage, status);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the Viola Clinics backend API. Verify the API server is running.',
      0,
      'NETWORK_ERROR',
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    throw parseApiErrorPayload(
      payload,
      response.status,
      response.status === 401
        ? 'Please sign in to continue.'
        : 'The request could not be completed.',
    );
  }

  if (payload === null) {
    throw new ApiError(
      'The clinic server returned an unexpected response.',
      response.status || 502,
      'INVALID_API_RESPONSE',
    );
  }

  return payload as T;
}

export const apiClient = {
  // Auth
  me: (signal?: AbortSignal) => apiRequest<{ user: UserAccount }>('/auth/me', { signal }),

  register: (input: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    preferredLanguage?: 'en' | 'ar';
  }) =>
    apiRequest<{ user: UserAccount }>('/auth/register', {
      method: 'POST',
      body: input,
    }),

  login: (input: { email: string; password: string }) =>
    apiRequest<{ user: UserAccount }>('/auth/login', {
      method: 'POST',
      body: input,
    }),

  logout: () =>
    apiRequest<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
    }),

  // Public Catalog
  getServices: (
    params?: { category?: string; q?: string },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') {
      qs.set('category', params.category);
    }
    if (params?.q?.trim()) {
      qs.set('q', params.q.trim());
    }
    const query = qs.toString();
    return apiRequest<{ count: number; services: TreatmentService[] }>(
      `/services${query ? `?${query}` : ''}`,
      { signal },
    );
  },

  getDoctors: (serviceId?: string, signal?: AbortSignal) => {
    const query = serviceId
      ? `?serviceId=${encodeURIComponent(serviceId)}`
      : '';
    return apiRequest<{ count: number; doctors: DoctorProfile[] }>(
      `/doctors${query}`,
      { signal },
    );
  },

  getClinicHours: (signal?: AbortSignal) =>
    apiRequest<ClinicHoursResponse>('/clinic-hours', { signal }),

  // Availability & Patient Appointments
  getAvailability: (
    doctorId: string,
    serviceId: string,
    date: string,
    signal?: AbortSignal,
    excludeAppointmentId?: string,
  ) => {
    const qs = new URLSearchParams({ doctorId, serviceId, date });
    if (excludeAppointmentId) {
      qs.set('excludeAppointmentId', excludeAppointmentId);
    }
    return apiRequest<AvailabilityResponse>(
      `/appointments/availability?${qs.toString()}`,
      { signal },
    );
  },

  createAppointment: (input: {
    doctorId: string;
    serviceId: string;
    startsAt: string;
    contactPhone: string;
    patientName?: string;
    reminderConsent: boolean;
  }) =>
    apiRequest<{ appointment: AppointmentRecord }>('/appointments', {
      method: 'POST',
      body: input,
    }),

  getMyAppointments: (signal?: AbortSignal) =>
    apiRequest<{ count: number; appointments: AppointmentRecord[] }>(
      '/appointments/mine',
      { signal },
    ),

  getMyFollowUps: (signal?: AbortSignal) =>
    apiRequest<{ followUps: import('../types/clinic').PatientFollowUpRecord[] }>(
      '/follow-ups/mine',
      { signal },
    ),

  updateFollowUpReminder: (id: string, reminderEnabled: boolean) =>
    apiRequest<{ followUp: import('../types/clinic').PatientFollowUpRecord }>(
      `/follow-ups/${encodeURIComponent(id)}/reminder`,
      {
        method: 'PATCH',
        body: { reminderEnabled },
      },
    ),

  cancelAppointment: (id: string, reason?: string) =>
    apiRequest<{ appointment: AppointmentRecord }>(
      `/appointments/${encodeURIComponent(id)}/cancel`,
      {
        method: 'PATCH',
        body: reason ? { reason } : {},
      },
    ),

  updateReminderConsent: (
    id: string,
    input: { reminderConsent: boolean; contactPhone?: string },
  ) =>
    apiRequest<{ appointment: AppointmentRecord }>(
      `/appointments/${encodeURIComponent(id)}/reminder`,
      {
        method: 'PATCH',
        body: input,
      },
    ),

  // Staff Endpoints (Doctor Schedule, EMR & Reception Calendar/Reminders)
  getDoctorAppointments: (signal?: AbortSignal) =>
    apiRequest<{ count: number; appointments: AppointmentRecord[] }>(
      '/appointments/doctor',
      { signal },
    ),

  getStaffAppointments: (
    params?: { doctorId?: string; status?: string },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params?.doctorId && params.doctorId !== 'ALL') {
      qs.set('doctorId', params.doctorId);
    }
    if (params?.status && params.status !== 'ALL') {
      qs.set('status', params.status);
    }
    const query = qs.toString();
    return apiRequest<{ count: number; appointments: AppointmentRecord[] }>(
      `/appointments${query ? `?${query}` : ''}`,
      { signal },
    );
  },

  updateAppointmentStatus: (
    id: string,
    status: Extract<AppointmentStatus, 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'>,
  ) =>
    apiRequest<{ appointment: AppointmentRecord }>(
      `/appointments/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: { status },
      },
    ),

  rescheduleAppointment: (id: string, startsAt: string) =>
    apiRequest<{ appointment: AppointmentRecord }>(
      `/appointments/${encodeURIComponent(id)}/reschedule`,
      {
        method: 'PATCH',
        body: { startsAt },
      },
    ),

  getAuthorizedEmrPatients: (signal?: AbortSignal) =>
    apiRequest<{ patients: AuthorizedEmrPatient[] }>('/emr/patients', { signal }),

  getPatientEmrRecords: (patientId: string, signal?: AbortSignal) =>
    apiRequest<{ records: ClinicalRecordEntry[] }>(
      `/emr/patients/${encodeURIComponent(patientId)}`,
      { signal },
    ),

  createEmrRecord: (input: {
    patientId: string;
    appointmentId?: string;
    diagnosis: string;
    procedure: string;
    plan?: string;
    aftercare?: string;
  }) =>
    apiRequest<{ record: ClinicalRecordEntry }>('/emr', {
      method: 'POST',
      body: input,
    }),

  getStaffReminders: (signal?: AbortSignal) =>
    apiRequest<{ reminders: StaffReminderRecord[] }>('/reminders', { signal }),
};
