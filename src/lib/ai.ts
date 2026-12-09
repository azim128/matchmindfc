import "server-only";
import { neon } from "@neon/ai-sdk-provider";
import { generateText } from "ai";

// Neon AI Gateway. `neon deploy` writes NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN;
// the provider reads them directly. Used by admins to draft a short Bangla match preview.

export const AI_MODEL = process.env.AI_MODEL ?? "claude-haiku-4-5";

export function aiConfigured() {
  return Boolean(process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN);
}

export async function draftMatchPreview(input: { home: string; away: string; competition: string; kickoff: string }) {
  if (!aiConfigured()) throw new Error("AI Gateway not configured. Run `neon deploy`.");
  const { text } = await generateText({
    model: neon(AI_MODEL),
    system:
      "তুমি MatchMind FC-এর বাংলা ফুটবল লেখক। বন্ধুর মতো 'তুমি' দিয়ে লেখো। ছোট, উত্তেজনাপূর্ণ, তথ্য বানিয়ে বলবে না। কোনো বাজি বা জুয়ার কথা বলবে না।",
    prompt: `${input.competition}: ${input.home} বনাম ${input.away}, কিকঅফ ${input.kickoff} (বাংলাদেশ সময়)। ২-৩ বাক্যে একটা প্রিভিউ লেখো যেটা ফ্যানদের স্কোর প্রেডিক্ট করতে উৎসাহ দেবে। শেষে একটা প্রশ্ন রাখো।`,
    maxOutputTokens: 300,
  });
  return text.trim();
}
