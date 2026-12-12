/** Clinic-facing date and time strings, in the language the page is reading.
 *  Dates always come from the API as a Cairo calendar date (YYYY-MM-DD), so
 *  they are parsed at noon UTC and formatted in UTC to avoid a day slipping. */

export function formatDate(isoDate, lang) {
  if (!isoDate) return '';
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T12:00:00Z`));
}

/** "14:30" → "2:30 PM" / "2:30 م". The clinic speaks in twelve-hour time. */
export function formatTime(clock, lang) {
  if (!clock) return '';
  const [hourText, minute] = String(clock).split(':');
  const hour = Number(hourText);
  const suffix = hour < 12 ? (lang === 'ar' ? 'ص' : 'AM') : lang === 'ar' ? 'م' : 'PM';
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${minute} ${suffix}`;
}

export function formatRange(start, end, lang) {
  return `${formatTime(start, lang)} – ${formatTime(end, lang)}`;
}
