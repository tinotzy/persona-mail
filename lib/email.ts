// Shared email validation for Persona Mail.
// The Emailnator upstream can return addresses on domains other than
// gmail.com (e.g. smartnator.com), so validation must accept any
// well-formed domain the provider hands us — never a hardcoded list.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/**
 * Basic format validation: non-empty local part, `@`, and a domain with
 * at least one dot (e.g. gmail.com, googlemail.com, smartnator.com).
 * Case-insensitive; callers should trim before checking.
 */
export function isValidEmail(email: string): boolean {
  if (typeof email !== "string") return false;
  const value = email.trim();
  if (value.length === 0 || value.length > 254) return false;
  return EMAIL_PATTERN.test(value);
}
