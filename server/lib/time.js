/**
 * Clinic-local time helpers. Appointments are stored as UTC instants; every
 * calculation a receptionist or doctor sees is in Africa/Cairo wall-clock time.
 */
import { CLINIC_TIME_ZONE } from '../env.js';

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CLINIC_TIME_ZONE,
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: CLINIC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function offsetMs(instant) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(instant).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - instant.getTime();
}

/** 'YYYY-MM-DD' → 0 (Sunday) .. 6 (Saturday) */
export function weekdayOf(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Local wall-clock date + minutes from midnight → UTC instant. */
export function localToUtc(dateString, minutesFromMidnight) {
  const [year, month, day] = dateString.split('-').map(Number);
  const naive = Date.UTC(year, month - 1, day) + minutesFromMidnight * 60_000;
  let instant = naive - offsetMs(new Date(naive));
  // Second pass settles the hour either side of a DST transition.
  instant = naive - offsetMs(new Date(instant));
  return new Date(instant);
}

/** UTC instant → 'YYYY-MM-DD' in clinic time. */
export function localDateString(instant) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(instant).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Minutes from local midnight for a UTC instant. */
export function localMinutes(instant) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(instant).map((p) => [p.type, p.value]));
  return (Number(parts.hour) % 24) * 60 + Number(parts.minute);
}

/** 'HH:MM' label in clinic time. */
export function clockLabel(instant) {
  return clockFormatter.format(instant);
}

/** Minutes from midnight → '14:30' */
export function minutesToClock(minutes) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
