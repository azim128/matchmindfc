// Seeds competitions and teams (Bangla + English names, club colours). Idempotent.
// Logos are left empty on purpose: upload them from /admin/teams (club crests are trademarks).
// Usage: npm run db:seed   (reads DATABASE_URL from .env.local)
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { Pool } from "pg";

const competitions = [
  ["Premier League", "প্রিমিয়ার লিগ", "epl"],
  ["La Liga", "লা লিগা", "laliga"],
  ["UEFA Champions League", "চ্যাম্পিয়নস লিগ", "ucl"],
  ["Serie A", "সিরি আ", "seriea"],
  ["Bundesliga", "বুন্দেসলিগা", "bundesliga"],
];

// [English, Bangla, short, colour]
const teams = [
  ["Arsenal", "আর্সেনাল", "ARS", "#EF0107"],
  ["Chelsea", "চেলসি", "CHE", "#034694"],
  ["Liverpool", "লিভারপুল", "LIV", "#C8102E"],
  ["Manchester City", "ম্যানচেস্টার সিটি", "MCI", "#6CABDD"],
  ["Manchester United", "ম্যানচেস্টার ইউনাইটেড", "MUN", "#DA291C"],
  ["Tottenham Hotspur", "টটেনহাম", "TOT", "#132257"],
  ["Newcastle United", "নিউক্যাসল", "NEW", "#241F20"],
  ["Aston Villa", "অ্যাস্টন ভিলা", "AVL", "#670E36"],
  ["Real Madrid", "রিয়াল মাদ্রিদ", "RMA", "#FEBE10"],
  ["Barcelona", "বার্সেলোনা", "BAR", "#A50044"],
  ["Atletico Madrid", "অ্যাতলেতিকো মাদ্রিদ", "ATM", "#CB3524"],
  ["Sevilla", "সেভিয়া", "SEV", "#D4021D"],
  ["Real Sociedad", "রিয়াল সোসিয়েদাদ", "RSO", "#0067B1"],
  ["Athletic Club", "অ্যাথলেটিক ক্লাব", "ATH", "#EE2523"],
  ["Inter Milan", "ইন্টার মিলান", "INT", "#0068A8"],
  ["AC Milan", "এসি মিলান", "MIL", "#FB090B"],
  ["Juventus", "জুভেন্টাস", "JUV", "#1C1C1C"],
  ["Napoli", "নাপোলি", "NAP", "#12A0D7"],
  ["AS Roma", "রোমা", "ROM", "#8E1F2F"],
  ["Lazio", "লাৎসিও", "LAZ", "#87D8F7"],
  ["Bayern Munich", "বায়ার্ন মিউনিখ", "BAY", "#DC052D"],
  ["Borussia Dortmund", "বরুসিয়া ডর্টমুন্ড", "BVB", "#FDE100"],
  ["Bayer Leverkusen", "বায়ার লেভারকুসেন", "B04", "#E32221"],
  ["RB Leipzig", "আরবি লাইপজিগ", "RBL", "#DD0741"],
  ["Paris Saint-Germain", "পিএসজি", "PSG", "#004170"],
  ["Benfica", "বেনফিকা", "BEN", "#E83030"],
  ["Porto", "পোর্তো", "POR", "#00428C"],
  ["Ajax", "আয়াক্স", "AJA", "#D2122E"],
];

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");
  const pool = new Pool({ connectionString: url });
  for (const [en, bnName, slug] of competitions) {
    await pool.query(
      `insert into competitions (name_en, name_bn, slug) values ($1,$2,$3)
       on conflict (slug) do update set name_en = excluded.name_en, name_bn = excluded.name_bn`,
      [en, bnName, slug],
    );
  }
  for (const [en, bnName, short, color] of teams) {
    const hit = await pool.query(`select id from teams where name_en = $1`, [en]);
    if (hit.rowCount) await pool.query(`update teams set name_bn=$2, short_name=$3, color=$4 where name_en=$1`, [en, bnName, short, color]);
    else await pool.query(`insert into teams (name_en, name_bn, short_name, color) values ($1,$2,$3,$4)`, [en, bnName, short, color]);
  }
  const c = await pool.query(`select (select count(*) from competitions)::int c, (select count(*) from teams)::int t`);
  console.log(`seeded: ${c.rows[0].c} competitions, ${c.rows[0].t} teams`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
