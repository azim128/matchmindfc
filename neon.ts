import { defineConfig } from "@neon/config/v1";

// Neon services for MatchMind Predictor.
// Apply with `neon deploy` (alias for `neon config apply`); it also pulls env vars into .env.local.
export default defineConfig({
  preview: {
    // Live prediction split on the match page (see src/lib/realtime.ts).
    realtime: {
      allowedOrigins: [
        "http://localhost:3000",
        "https://matchmindfc.vercel.app",
        "https://matchmindfc-azim128s-projects.vercel.app",
      ],
    },
  },
  // Managed Better Auth: email/password now, Google later (see src/lib/auth/server.ts).
  auth: true,
  functions: {
    // Public stats API for the /matchmind page and brand media kit (see functions/stats.ts).
    stats: { name: "MatchMind stats API", source: "./functions/stats.ts" },
  },
  buckets: {
    // Team, competition, sponsor and prize images. Public reads, authenticated writes.
    media: { access: "public_read" },
  },
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
});
