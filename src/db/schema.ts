import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const roleEnum = pgEnum("user_role", ["user", "admin"]);
export const matchStatusEnum = pgEnum("match_status", ["scheduled", "live", "finished", "postponed"]);
export const slotEnum = pgEnum("sponsor_slot", ["header", "match", "share_card", "prize", "post_predict"]);
export const periodEnum = pgEnum("period_type", ["week", "month", "round"]);
export const platformEnum = pgEnum("video_platform", ["youtube", "facebook"]);
export const eventTypeEnum = pgEnum("event_type", ["share", "sponsor_impression", "sponsor_click", "video_click", "visit"]);

/**
 * App users. Two kinds:
 * - guest players: name + phone only (is_guest = true)
 * - account users: linked to Neon Auth (Managed Better Auth) through auth_user_id
 * Passwords and OAuth accounts live in Neon Auth's neon_auth schema, not here.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authUserId: text("auth_user_id").unique(),
    name: text("name").notNull(),
    username: text("username").notNull().unique(),
    phone: text("phone").unique(),
    email: text("email").unique(),
    isGuest: boolean("is_guest").notNull().default(true),
    image: text("image"),
    role: roleEnum("role").notNull().default("user"),
    isBanned: boolean("is_banned").notNull().default(false),
    refBy: uuid("ref_by"),
    refSrc: text("ref_src"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [check("users_phone_or_email", sql`${t.phone} is not null or ${t.email} is not null`)],
);

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameEn: text("name_en").notNull(),
  nameBn: text("name_bn").notNull(),
  shortName: text("short_name").notNull(),
  logoUrl: text("logo_url"),
  color: text("color").notNull().default("#22C55E"),
});

export const competitions = pgTable("competitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameEn: text("name_en").notNull(),
  nameBn: text("name_bn").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
});

export const sponsors = pgTable("sponsors", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  linkUrl: text("link_url"),
  taglineBn: text("tagline_bn"),
  activeFrom: ts("active_from"),
  activeTo: ts("active_to"),
  isActive: boolean("is_active").notNull().default(true),
});

/**
 * A batch of matches fans predict together, e.g. "UCL নাইট ৬" or "লা লিগা ম্যাচডে ৩".
 * A batch can hold one match or many. Each match still locks at its own kickoff.
 */
export const rounds = pgTable("rounds", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  titleBn: text("title_bn").notNull(),
  /** English title for share images, which can't render Bangla conjuncts. */
  titleEn: text("title_en"),
  subtitleBn: text("subtitle_bn"),
  competitionId: uuid("competition_id").references(() => competitions.id),
  isFeatured: boolean("is_featured").notNull().default(false),
  sponsorId: uuid("sponsor_id").references(() => sponsors.id),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    competitionId: uuid("competition_id").notNull().references(() => competitions.id),
    homeTeamId: uuid("home_team_id").notNull().references(() => teams.id),
    awayTeamId: uuid("away_team_id").notNull().references(() => teams.id),
    kickoffAt: ts("kickoff_at").notNull(),
    status: matchStatusEnum("status").notNull().default("scheduled"),
    homeScore: smallint("home_score"),
    awayScore: smallint("away_score"),
    isFeatured: boolean("is_featured").notNull().default(false),
    videoUrl: text("video_url"),
    previewBn: text("preview_bn"),
    sponsorId: uuid("sponsor_id").references(() => sponsors.id),
    roundId: uuid("round_id").references(() => rounds.id, { onDelete: "set null" }),
    resultVersion: integer("result_version").notNull().default(0),
    /** football-data.org match id, filled in the first time auto results match this fixture. */
    fdId: integer("fd_id"),
    /** "auto" when the score came from football-data.org, "admin" when typed in by hand (auto never overwrites it). */
    resultSource: text("result_source"),
    finishedAt: ts("finished_at"),
    syncedAt: ts("synced_at"),
  },
  (t) => [index("matches_kickoff_idx").on(t.kickoffAt), index("matches_round_idx").on(t.roundId)],
);

export const predictions = pgTable(
  "predictions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
    homeScore: smallint("home_score").notNull(),
    awayScore: smallint("away_score").notNull(),
    points: smallint("points"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("predictions_user_match_uq").on(t.userId, t.matchId),
    index("predictions_match_idx").on(t.matchId),
    check("predictions_score_range", sql`${t.homeScore} between 0 and 20 and ${t.awayScore} between 0 and 20`),
  ],
);

export const sponsorPlacements = pgTable("sponsor_placements", {
  id: uuid("id").primaryKey().defaultRandom(),
  sponsorId: uuid("sponsor_id").notNull().references(() => sponsors.id, { onDelete: "cascade" }),
  slot: slotEnum("slot").notNull(),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "cascade" }),
  priority: integer("priority").notNull().default(0),
});

export const prizes = pgTable("prizes", {
  id: uuid("id").primaryKey().defaultRandom(),
  periodType: periodEnum("period_type").notNull(),
  periodStart: date("period_start").notNull(),
  /** Set for batch prizes (period_type = 'round'): the batch whose top player wins. */
  roundId: uuid("round_id").references(() => rounds.id, { onDelete: "cascade" }),
  titleBn: text("title_bn").notNull(),
  descriptionBn: text("description_bn"),
  imageUrl: text("image_url"),
  sponsorId: uuid("sponsor_id").references(() => sponsors.id),
  winnerUserId: uuid("winner_user_id").references(() => users.id),
});

export const featuredVideos = pgTable("featured_videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  platform: platformEnum("platform").notNull(),
  url: text("url").notNull(),
  titleBn: text("title_bn").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: eventTypeEnum("type").notNull(),
    userId: uuid("user_id"),
    matchId: uuid("match_id"),
    sponsorId: uuid("sponsor_id"),
    platform: text("platform"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("events_type_created_idx").on(t.type, t.createdAt), index("events_sponsor_idx").on(t.sponsorId)],
);

/** Messages from the contact form: fans (feedback, problems) and brands (sponsorship). */
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(), // brand | problem | feedback | prize | other
    name: text("name").notNull(),
    contact: text("contact").notNull(), // phone (01XXXXXXXXX) or email
    company: text("company"),
    message: text("message").notNull(),
    pageUrl: text("page_url"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").notNull().default("new"), // new | done
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("contact_messages_status_created_idx").on(t.status, t.createdAt)],
);

/** Simple fixed-window rate limiter stored in Postgres (spec: "Postgres-ভিত্তিক সহজ কাউন্টার"). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: ts("reset_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type Competition = typeof competitions.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type Round = typeof rounds.$inferSelect;
export type Prediction = typeof predictions.$inferSelect;
export type Sponsor = typeof sponsors.$inferSelect;
export type ContactMessage = typeof contactMessages.$inferSelect;
