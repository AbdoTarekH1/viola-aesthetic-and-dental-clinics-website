import { parsePhoneNumberFromString } from 'libphonenumber-js';

/** Accepts Egyptian local formats (010…, 011…, +20…) and returns E.164, or null. */
export function normalizePhone(input) {
  if (typeof input !== 'string' || input.trim() === '') return null;
  const parsed = parsePhoneNumberFromString(input.trim(), 'EG');
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}
