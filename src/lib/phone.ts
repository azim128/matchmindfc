// Bangladeshi mobile numbers are stored as 01XXXXXXXXX.

export const PHONE_RE = /^01[3-9]\d{8}$/;

export function normalizePhone(input: string): string | null {
  let s = input.replace(/[\s\-().]/g, "");
  // Bangla digits → ASCII
  s = s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  if (s.startsWith("+880")) s = "0" + s.slice(4);
  else if (s.startsWith("880")) s = "0" + s.slice(3);
  return PHONE_RE.test(s) ? s : null;
}
