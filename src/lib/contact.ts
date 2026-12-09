// Contact form topics. Kept outside the "use server" file, which may only export async functions.
export const KINDS = {
  brand: "ব্র্যান্ড পার্টনারশিপ / স্পনসরশিপ",
  problem: "অ্যাপে সমস্যা",
  prize: "পুরস্কার নিয়ে",
  feedback: "পরামর্শ / মতামত",
  other: "অন্য কিছু",
} as const;

export type ContactKind = keyof typeof KINDS;
export type ContactState = { ok: boolean; error?: string } | null;
