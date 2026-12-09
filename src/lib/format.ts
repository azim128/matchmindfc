// Bangla digits, Dhaka-time dates and countdowns. Used everywhere numbers or times are shown.

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBn(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export const TZ = "Asia/Dhaka";

const BN_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const BN_DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

/** Parts of a date in Dhaka time. */
export function dhakaParts(d: Date) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour) % 24,
    minute: Number(p.minute),
    weekday: wd,
  };
}

function dayPeriod(hour: number) {
  if (hour >= 4 && hour < 6) return "ভোর";
  if (hour >= 6 && hour < 12) return "সকাল";
  if (hour >= 12 && hour < 15) return "দুপুর";
  if (hour >= 15 && hour < 18) return "বিকেল";
  if (hour >= 18 && hour < 20) return "সন্ধ্যা";
  return "রাত";
}

/** "রাত ১২:৩০" */
export function bnTime(d: Date) {
  const { hour, minute } = dhakaParts(d);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${dayPeriod(hour)} ${toBn(h12)}:${toBn(String(minute).padStart(2, "0"))}`;
}

/** "১৪ ডিসেম্বর" */
export function bnDate(d: Date) {
  const { day, month } = dhakaParts(d);
  return `${toBn(day)} ${BN_MONTHS[month - 1]}`;
}

function dayKey(d: Date) {
  const p = dhakaParts(d);
  return Date.UTC(p.year, p.month - 1, p.day);
}

/**
 * Kickoff label that avoids day confusion for midnight European games.
 * e.g. "আজ রাত ১:০০ (বুধবার রাত)" or "১৪ ডিসেম্বর, রাত ১২:৩০ (শনিবার রাত)"
 * A kickoff between 00:00 and 04:00 is described as the previous evening's "night".
 */
export function bnKickoff(d: Date, now = new Date()) {
  const p = dhakaParts(d);
  const diffDays = Math.round((dayKey(d) - dayKey(now)) / 86_400_000);
  const time = bnTime(d);
  const lateNight = p.hour < 4;
  let label: string;
  if (diffDays === 0) label = `আজ ${time}`;
  else if (diffDays === 1 && !lateNight) label = `আগামীকাল ${time}`;
  else if (diffDays === 1 && lateNight) label = `আজ দিবাগত ${time}`;
  else if (diffDays === -1) label = `গতকাল ${time}`;
  else label = `${bnDate(d)}, ${time}`;
  if (lateNight) {
    const prevDay = (p.weekday + 6) % 7;
    label += ` (${BN_DAYS[prevDay]} রাত)`;
  }
  return label;
}

/** "কিকঅফ ২ ঘণ্টা ১৫ মিনিট পরে" */
export function bnCountdown(ms: number) {
  if (ms <= 0) return "ম্যাচ শুরু হয়ে গেছে";
  const totalMin = Math.floor(ms / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  const parts: string[] = [];
  if (days) parts.push(`${toBn(days)} দিন`);
  if (hours) parts.push(`${toBn(hours)} ঘণ্টা`);
  if (!days && (mins || !hours)) parts.push(`${toBn(mins)} মিনিট`);
  return `কিকঅফ ${parts.join(" ")} পরে`;
}

export function maskPhone(phone: string | null | undefined) {
  if (!phone) return "";
  return `${phone.slice(0, 3)}XX-XXX${phone.slice(-3)}`;
}

/** Start of the current leaderboard week: Friday 06:00 Dhaka time (= Friday 00:00 UTC). */
export function weekStart(now = new Date()) {
  // Dhaka is UTC+6, so Friday 06:00 Dhaka == Friday 00:00 UTC.
  const utcDay = now.getUTCDay();
  const daysSinceFri = (utcDay - 5 + 7) % 7;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceFri));
  return start;
}

/** Start of the current month in Dhaka time. */
export function monthStart(now = new Date()) {
  const p = dhakaParts(now);
  return new Date(Date.UTC(p.year, p.month - 1, 1, -6));
}
