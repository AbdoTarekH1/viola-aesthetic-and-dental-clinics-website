export class ApiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function request(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${API_BASE}/api${path}`, {
    method,
    credentials: API_BASE ? 'include' : 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(payload?.error?.message ?? 'The request could not be completed.', {
      status: response.status,
      code: payload?.error?.code,
    });
  }

  return payload;
}

export const api = {
  me: () => request('/auth/me'),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  services: () => request('/services'),
  doctors: (serviceId) => request(`/doctors?serviceId=${encodeURIComponent(serviceId)}`),
  availability: (doctorId, serviceId, date, signal) =>
    request(
      `/appointments/availability?doctorId=${encodeURIComponent(doctorId)}&serviceId=${encodeURIComponent(
        serviceId,
      )}&date=${encodeURIComponent(date)}`,
      { signal },
    ),

  book: (body) => request('/appointments', { method: 'POST', body }),
  mine: () => request('/appointments/mine'),
  cancel: (id, reason) => request(`/appointments/${id}/cancel`, { method: 'PATCH', body: reason ? { reason } : {} }),
  setReminder: (id, body) => request(`/appointments/${id}/reminder`, { method: 'PATCH', body }),
};

/** Today in clinic time, as YYYY-MM-DD, for the date input's minimum. */
export function clinicToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
}

export function dayOptions(count = 10) {
  const options = [];
  const now = new Date();
  for (let index = 0; options.length < count; index += 1) {
    const date = new Date(now.getTime() + index * 86_400_000);
    const iso = date.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    // Date-only strings parse as UTC midnight, so getUTCDay is the calendar weekday.
    const closed = new Date(`${iso}T00:00:00Z`).getUTCDay() === 5;
    options.push({
      iso,
      label: date.toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo', weekday: 'short' }),
      day: date.toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo', day: '2-digit' }),
      closed,
    });
  }
  return options;
}
