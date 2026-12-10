import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { toBn } from "@/lib/format";

// Share cards rendered with next/og (Satori). Satori can't shape Bangla conjuncts, so:
//  - variable text on the card is digits (Bangla digits are single glyphs), English team names and usernames
//  - fixed Bangla lines are pre-rendered PNGs (scripts/render-card-text.py, real shaping in Chrome)

const ASSETS = path.join(process.cwd(), "assets");

type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: "normal" };
let fontCache: Font[] | null = null;
async function fonts(): Promise<Font[]> {
  if (fontCache) return fontCache;
  const load = async (f: string) => {
    const b = await readFile(path.join(ASSETS, "fonts", f));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  fontCache = await Promise.all([
    ...([400, 600, 700] as const).flatMap((w) => [
      load(`hind-siliguri-latin-${w}-normal.woff`).then((data) => ({ name: "Hind", data, weight: w, style: "normal" as const })),
      load(`hind-siliguri-bengali-${w}-normal.woff`).then((data) => ({ name: "HindBn", data, weight: w, style: "normal" as const })),
    ]),
    ...([700] as const).flatMap((w) => [
      load(`anek-bangla-latin-800-normal.woff`).then((data) => ({ name: "Anek", data, weight: w, style: "normal" as const })),
      load(`anek-bangla-bengali-800-normal.woff`).then((data) => ({ name: "AnekBn", data, weight: w, style: "normal" as const })),
    ]),
  ]);
  return fontCache;
}

const imgCache = new Map<string, { src: string; w: number; h: number }>();
async function textImg(key: string) {
  const hit = imgCache.get(key);
  if (hit) return hit;
  const buf = await readFile(path.join(ASSETS, "card-text", `${key}.png`));
  // PNG width/height live at bytes 16..24 of the IHDR chunk.
  const w = buf.readUInt32BE(16) / 2;
  const h = buf.readUInt32BE(20) / 2;
  const v = { src: `data:image/png;base64,${buf.toString("base64")}`, w, h };
  imgCache.set(key, v);
  return v;
}

async function logoData() {
  const png = await readFile(path.join(process.cwd(), "public", "logo-mark.png"));
  return `data:image/png;base64,${png.toString("base64")}`;
}

const isLatin = (v: string) => /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}\p{S}]*$/u.test(v);
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const nameCache = new Map<string, { src: string; w: number; h: number }>();

/**
 * Text Satori can't shape (Bangla names): rendered by Pango/HarfBuzz through sharp with the Hind Siliguri TTF,
 * at 2x for sharpness, and returned as an image sized for `size` px text.
 */
async function shapedText(text: string, size: number, color: string) {
  const key = `${text}|${size}|${color}`;
  const hit = nameCache.get(key);
  if (hit) return hit;
  const { default: sharp } = await import("sharp");
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${color}">${esc(text)}</span>`,
      font: `Hind Siliguri Bold ${Math.round(size * 2)}`,
      fontfile: path.join(ASSETS, "fonts-ttf", "HindSiliguri-Bold.ttf"),
      rgba: true,
      dpi: 72,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  const v = { src: `data:image/png;base64,${data.toString("base64")}`, w: info.width / 2, h: info.height / 2 };
  if (nameCache.size > 500) nameCache.clear();
  nameCache.set(key, v);
  return v;
}

/** A player's name in any script. Latin goes to Satori as text; anything else becomes a shaped image. */
async function nameNode(name: string, size: number, color: string, maxWidth: number) {
  const clean = name.trim().slice(0, 28) || "-";
  if (isLatin(clean)) {
    // Shrink long names to fit (roughly 0.55em per character).
    const fs = Math.round(Math.min(size, maxWidth / (clean.length * 0.55)));
    return <span style={{ display: "flex", fontSize: fs, fontWeight: 700, color, whiteSpace: "nowrap" }}>{clean}</span>;
  }
  const t = await shapedText(clean, size, color);
  const k = Math.min(1, maxWidth / t.w);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={t.src} width={Math.round(t.w * k)} height={Math.round(t.h * k)} alt="" />;
}

export type CardTeam = { nameEn: string; shortName: string; color: string; logoUrl: string | null };
export type CardData = {
  home: CardTeam;
  away: CardTeam;
  homeScore: number;
  awayScore: number;
  playerName: string;
  competition: string;
  kickoffAt: Date;
  points: number | null; // null until the match is finished
  sponsor?: { name: string; logoUrl: string | null } | null;
};

export type CardFormat = "og" | "story" | "square";
export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

const C = { bg: "#072619", surface: "#0c3424", primary: "#f0444a", accent: "#ffd447", danger: "#f0444a", text: "#eef5ef", muted: "#9cbcad", win: "#ffd447" };

/** Latin-only names render fine; anything else falls back to a safe label. */
export function safeName(name: string, username: string) {
  return /^[\p{Script=Latin}0-9 .'_-]+$/u.test(name) ? name.slice(0, 24) : `@${username}`;
}

/** "Tue 15 Dec, 1:00 am (BD)"; after-midnight kickoffs add "· Mon night" so the day is clear. */
function englishKickoff(d: Date) {
  const base = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "numeric", hour12: false }).format(d)) % 24;
  if (hour < 4) {
    const prev = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", weekday: "short" }).format(new Date(d.getTime() - 6 * 3600_000));
    return `${base} (BD) · ${prev} night`;
  }
  return `${base} (BD)`;
}

/** Club logo on a light round plate, so dark crests (Juventus, Inter, Newcastle) stay visible on the green card. */
function LogoPlate({ src, size }: { src: string; size: number }) {
  return (
    <div style={{ display: "flex", width: size, height: size, borderRadius: size, background: "#f4f8f5", border: `${Math.max(2, Math.round(size * 0.035))}px solid rgba(255,212,71,.85)`, boxShadow: "0 6px 18px rgba(0,0,0,.35)", alignItems: "center", justifyContent: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={Math.round(size * 0.84)} height={Math.round(size * 0.84)} style={{ objectFit: "contain" }} alt="" />
    </div>
  );
}

function Team({ t, size }: { t: CardTeam; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: size * 2.6 }}>
      {t.logoUrl ? (
        <LogoPlate src={t.logoUrl} size={Math.round(size * 1.4)} />
      ) : (
        <div style={{ display: "flex", width: size, height: size, borderRadius: size, background: t.color, border: "4px solid rgba(238,245,239,.85)", alignItems: "center", justifyContent: "center", color: "white", fontSize: size * 0.3, fontWeight: 700 }}>
          {t.shortName}
        </div>
      )}
      <div style={{ display: "flex", marginTop: size * 0.18, fontSize: size * 0.3, fontWeight: 700, color: C.text, textAlign: "center", justifyContent: "center" }}>{t.nameEn}</div>
    </div>
  );
}

function Img({ i, scale = 1 }: { i: { src: string; w: number; h: number }; scale?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={i.src} width={i.w * scale} height={i.h * scale} alt="" />;
}

export async function renderCard(data: CardData, format: CardFormat, opts: { headers?: Record<string, string> } = {}) {
  const [my, think, cta, logo, ptsImg] = await Promise.all([
    textImg("my-prediction"),
    textImg("what-do-you-think"),
    textImg("predict-cta"),
    logoData(),
    textImg("points"),
  ]);
  const badgeKey =
    data.points === null ? null : data.points === 5 ? "badge-exact" : data.points === 3 ? "badge-close" : data.points === 2 ? "badge-outcome" : "badge-miss";
  const badge = badgeKey ? await textImg(badgeKey) : null;
  const { width, height } = CARD_SIZES[format];
  const vertical = format !== "og";
  const s = format === "story" ? 1.5 : format === "square" ? 1.15 : 1; // content scale
  const teamSize = (vertical ? 150 : 120) * (format === "square" ? 0.9 : 1);
  const scoreSize = (vertical ? 190 : 150) * (format === "square" ? 0.85 : 1);
  const player = await nameNode(data.playerName, 34 * s, C.accent, width * 0.8);

  const badgeEl = badge ? (
    <div style={{ display: "flex", alignItems: "center", gap: 14 * s, background: data.points! > 0 ? C.accent : C.danger, borderRadius: 999, padding: `${10 * s}px ${28 * s}px`, marginTop: 18 * s }}>
      <Img i={badge} scale={s * 0.9} />
      {data.points! > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 * s }}>
          <span style={{ fontFamily: "Anek, AnekBn", fontSize: 44 * s, fontWeight: 700, color: "#072619" }}>+{toBn(data.points!)}</span>
          <Img i={ptsImg} scale={s * 0.9} />
        </div>
      )}
    </div>
  ) : null;

  const node = (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        background: `radial-gradient(circle at 50% 38%, #165a3d 0%, ${C.bg} 62%)`,
        fontFamily: "Hind, HindBn",
        color: C.text,
        padding: vertical ? 80 : 44,
      }}
    >
      <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", fontSize: 26 * s, color: C.muted }}>
        <span style={{ display: "flex" }}>{data.competition}</span>
        <span style={{ display: "flex" }}>{englishKickoff(data.kickoffAt)}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Img i={my} scale={s * 0.75} />
        <div style={{ display: "flex", marginBottom: 16 * s }}>{player}</div>
        <div style={{ display: "flex", flexDirection: vertical && format === "story" ? "column" : "row", alignItems: "center", gap: vertical ? 30 : 20 }}>
          <Team t={data.home} size={teamSize} />
          <div style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: scoreSize, fontWeight: 700, color: C.accent, lineHeight: 1, padding: `${scoreSize * 0.12}px ${scoreSize * 0.22}px`, background: "#04170f", border: "2px solid #0f3a28", borderRadius: 24 }}>
            {toBn(data.homeScore)}-{toBn(data.awayScore)}
          </div>
          <Team t={data.away} size={teamSize} />
        </div>
        {badgeEl}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        {!badge && <Img i={think} scale={s * 0.85} />}
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", marginTop: 14 * s }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={72 * s} height={72 * s} alt="" />
            <span style={{ display: "flex", fontSize: 30 * s, fontWeight: 700 }}>MatchMind FC</span>
          </div>
          {data.sponsor ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22 * s, color: C.muted }}>
              <span style={{ display: "flex" }}>Sponsored by</span>
              {data.sponsor.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.sponsor.logoUrl} height={40 * s} width={100 * s} style={{ objectFit: "contain" }} alt="" />
              ) : (
                <span style={{ display: "flex", color: C.text, fontWeight: 700 }}>{data.sponsor.name}</span>
              )}
            </div>
          ) : (
            <Img i={cta} scale={s * 0.7} />
          )}
        </div>
      </div>
    </div>
  );

  return new ImageResponse(node, { width, height, fonts: await fonts(), headers: opts.headers });
}

/** Match preview card: "কে জিতবে? প্রেডিক্ট করো" */
export async function renderMatchCard(m: { home: CardTeam; away: CardTeam; competition: string; kickoffAt: Date }) {
  const [cta, free, logo] = await Promise.all([textImg("match-cta"), textImg("free-game"), logoData()]);
  const node = (
    <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: 44, background: `radial-gradient(circle at 50% 42%, #165a3d 0%, ${C.bg} 62%)`, fontFamily: "Hind, HindBn", color: C.text }}>
      <div style={{ display: "flex", width: "100%", justifyContent: "space-between", fontSize: 26, color: C.muted }}>
        <span style={{ display: "flex" }}>{m.competition}</span>
        <span style={{ display: "flex" }}>{englishKickoff(m.kickoffAt)}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <Team t={m.home} size={140} />
        <div style={{ display: "flex", fontSize: 72, fontWeight: 700, color: C.muted }}>VS</div>
        <Team t={m.away} size={140} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Img i={cta} />
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={44} height={44} alt="" />
          <Img i={free} scale={0.9} />
        </div>
      </div>
    </div>
  );
  return new ImageResponse(node, { width: 1200, height: 630, fonts: await fonts() });
}

export type RoundCardRow = { home: CardTeam; away: CardTeam; homeScore: number | null; awayScore: number | null; points: number | null };
export type RoundCardData = { title: string; playerName: string; rows: RoundCardRow[]; totalPoints: number | null; sponsor?: { name: string; logoUrl: string | null } | null };

function SmallCrest({ t, size }: { t: CardTeam; size: number }) {
  return t.logoUrl ? (
    <LogoPlate src={t.logoUrl} size={size} />
  ) : (
    <div style={{ display: "flex", width: size, height: size, borderRadius: size, background: t.color, border: "3px solid rgba(238,245,239,.85)", alignItems: "center", justifyContent: "center", color: "white", fontSize: size * 0.32, fontWeight: 700 }}>
      {t.shortName}
    </div>
  );
}

/** Share image for a whole batch: title, player, one row per match with the predicted score. */
export async function renderRoundCard(data: RoundCardData, format: CardFormat, opts: { headers?: Record<string, string> } = {}) {
  const [cta, logo, ptsImg] = await Promise.all([textImg("predict-cta"), logoData(), textImg("points")]);
  const { width, height } = CARD_SIZES[format];
  const vertical = format !== "og";
  const maxRows = format === "og" ? 4 : format === "square" ? 5 : 8;
  const rows = data.rows.slice(0, maxRows);
  const more = data.rows.length - rows.length;
  const s = format === "story" ? 1.35 : format === "square" ? 1.05 : 1;
  const player = data.playerName ? await nameNode(data.playerName, 32 * s, C.accent, width * 0.8) : null;
  // Rows grow to fill the space when the batch is short, capped so one match doesn't look huge.
  const room = format === "og" ? 330 : format === "square" ? 620 : 1150;
  const gap = format === "og" ? 10 : 16;
  const rowH = Math.min(format === "og" ? 104 : format === "square" ? 170 : 300, Math.floor((room - gap * (rows.length - 1)) / Math.max(rows.length, 1)));
  const crest = Math.round(rowH * 0.78);
  const nameSize = Math.round(rowH * (vertical ? 0.24 : 0.27));
  // Long club names shrink instead of wrapping onto two lines.
  const fit = (n: string) => Math.round(nameSize * Math.min(1, (vertical ? 11 : 15) / n.length));

  const node = (
    <div style={{ width, height, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: vertical ? 72 : 40, background: `radial-gradient(circle at 50% 30%, #165a3d 0%, ${C.bg} 64%)`, fontFamily: "Hind, HindBn", color: C.text }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: 56 * s, fontWeight: 700, color: C.text, lineHeight: 1.1, textAlign: "center" }}>{data.title}</div>
        {player ? <div style={{ display: "flex", marginTop: 6 * s }}>{player}</div> : null}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap, padding: vertical ? "0 8px" : "0 60px" }}>
        {rows.map((r, i) =>
          vertical ? (
            // Portrait: crest above each club name, score in the middle, so long names never collide.
            <div key={i} style={{ display: "flex", alignItems: "center", height: rowH, padding: "0 18px", background: "rgba(4,23,15,.55)", border: "2px solid #1f5a42", borderRadius: 24 }}>
              {[r.home, null, r.away].map((t, j) =>
                t ? (
                  <div key={j} style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", gap: 8 }}>
                    <SmallCrest t={t} size={Math.round(rowH * 0.5)} />
                    <span style={{ display: "flex", fontSize: Math.round(rowH * 0.17 * Math.min(1, 14 / t.nameEn.length)), fontWeight: 700, whiteSpace: "nowrap" }}>{t.nameEn}</span>
                  </div>
                ) : (
                  <div key={j} style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "0 10px" }}>
                    <span style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: rowH * 0.46, fontWeight: 700, color: C.accent, lineHeight: 1 }}>
                      {r.homeScore === null ? "VS" : `${toBn(r.homeScore)}-${toBn(r.awayScore)}`}
                    </span>
                    {r.points !== null && (
                      <span style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: rowH * 0.17, fontWeight: 700, color: r.points ? C.accent : C.muted, marginTop: 6 }}>
                        {r.points ? `+${toBn(r.points)}` : "০"}
                      </span>
                    )}
                  </div>
                ),
              )}
            </div>
          ) : (
          <div key={i} style={{ display: "flex", alignItems: "center", height: rowH, padding: "0 20px", background: "rgba(4,23,15,.55)", border: "2px solid #1f5a42", borderRadius: 20 }}>
            <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 14 }}>
              <span style={{ display: "flex", fontSize: fit(r.home.nameEn), fontWeight: 700, whiteSpace: "nowrap" }}>{r.home.nameEn}</span>
              <SmallCrest t={r.home} size={crest} />
            </div>
            <div style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: rowH * (vertical ? 0.42 : 0.56), fontWeight: 700, color: C.accent, padding: vertical ? "0 14px" : "0 26px", lineHeight: 1 }}>
              {r.homeScore === null ? "VS" : `${toBn(r.homeScore)}-${toBn(r.awayScore)}`}
            </div>
            <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 14 }}>
              <SmallCrest t={r.away} size={crest} />
              <span style={{ display: "flex", fontSize: fit(r.away.nameEn), fontWeight: 700, whiteSpace: "nowrap" }}>{r.away.nameEn}</span>
            </div>
            {data.totalPoints !== null && (
              <div style={{ display: "flex", width: rowH * 0.9, justifyContent: "flex-end", fontFamily: "Anek, AnekBn", fontSize: rowH * 0.36, fontWeight: 700, color: r.points ? C.accent : C.muted }}>
                {r.points === null ? "" : r.points ? `+${toBn(r.points)}` : "০"}
              </div>
            )}
          </div>
        )
        )}
        {more > 0 && <div style={{ display: "flex", justifyContent: "center", fontSize: 26 * s, color: C.muted }}>+{toBn(more)} more</div>}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 * s }}>
        {data.totalPoints !== null && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 * s, background: C.accent, borderRadius: 999, padding: `${8 * s}px ${26 * s}px` }}>
            <span style={{ fontFamily: "Anek, AnekBn", fontSize: 40 * s, fontWeight: 700, color: "#072619" }}>{toBn(data.totalPoints)}</span>
            <Img i={ptsImg} scale={s * 0.85} />
          </div>
        )}
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={72 * s} height={72 * s} alt="" />
            <span style={{ display: "flex", fontSize: 28 * s, fontWeight: 700 }}>MatchMind FC</span>
          </div>
          {data.sponsor ? (
            <span style={{ display: "flex", fontSize: 22 * s, color: C.muted }}>Sponsored by {data.sponsor.name}</span>
          ) : (
            <Img i={cta} scale={s * 0.7} />
          )}
        </div>
      </div>
    </div>
  );
  return new ImageResponse(node, { width, height, fonts: await fonts(), headers: opts.headers });
}

/** Link preview for the home page and any page without its own image: full logo, name, invitation. */
export async function renderHomeCard() {
  const [cta, free, logoPng] = await Promise.all([textImg("predict-cta"), textImg("free-game"), readFile(path.join(process.cwd(), "public", "logo.png"))]);
  const logo = `data:image/png;base64,${logoPng.toString("base64")}`;
  const { width, height } = CARD_SIZES.og;
  const node = (
    <div style={{ width, height, display: "flex", alignItems: "center", padding: "0 64px", gap: 52, background: `radial-gradient(circle at 30% 50%, #165a3d 0%, ${C.bg} 70%)`, fontFamily: "Hind, HindBn", color: C.text }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} width={400} height={400} alt="" />
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: 76, fontWeight: 800, lineHeight: 1 }}>MatchMind</div>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: C.accent, lineHeight: 1 }}>Score Predictor</div>
        <div style={{ display: "flex", fontSize: 30, color: C.muted, lineHeight: 1.35, maxWidth: 560 }}>Premier League, La Liga, UCL & more</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 10 }}>
          <Img i={cta} scale={1.4} />
          <Img i={free} scale={0.95} />
        </div>
      </div>
    </div>
  );
  return new ImageResponse(node, { width, height, fonts: await fonts() });
}

export type WinnersCardData = {
  title: string;
  range: string;
  complete: boolean;
  rows: { rank: number; name: string; username: string; points: number; exact: number }[];
};

const MEDAL = ["#ffd447", "#d9e2e6", "#d9925a"];

/** Top 3 on a podium (2nd, 1st, 3rd), for Facebook and WhatsApp posts. Names stay Latin (Satori can't shape Bangla). */
export async function renderWinnersCard(data: WinnersCardData, format: CardFormat) {
  const [cta, logo] = await Promise.all([textImg("predict-cta"), logoData()]);
  const { width, height } = CARD_SIZES[format];
  const vertical = format !== "og";
  const s = format === "story" ? 1.85 : format === "square" ? 1.45 : 1;
  const order = [1, 0, 2]; // podium order: 2nd, 1st, 3rd
  const lift = [130, 88, 56].map((v) => v * s); // podium block heights for 1st (tallest), 2nd, 3rd
  const colW = format === "og" ? 320 : format === "square" ? 300 : 290;
  const names = await Promise.all(
    [0, 1, 2].map((i) => {
      const r = data.rows[i];
      return nameNode(r ? r.name : "-", (i === 0 ? 36 : 30) * s, C.text, colW * (i === 0 ? 1.08 : 1) * 0.95);
    }),
  );

  const node = (
    <div style={{ width, height, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: vertical ? 64 : 36, background: `radial-gradient(circle at 50% 35%, #1b6b47 0%, ${C.bg} 66%)`, fontFamily: "Hind, HindBn", color: C.text }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: 58 * s, fontWeight: 700, color: C.accent, letterSpacing: 1, lineHeight: 1.05 }}>{data.title}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6 * s }}>
          {data.range ? <span style={{ display: "flex", fontSize: 28 * s, color: C.muted }}>{data.range}</span> : null}
          {!data.complete && (
            <span style={{ display: "flex", fontSize: 22 * s, fontWeight: 700, color: C.bg, background: C.text, borderRadius: 999, padding: `${2 * s}px ${14 * s}px` }}>SO FAR</span>
          )}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: vertical ? 14 : 28 }}>
        {order.map((i) => {
          const r = data.rows[i];
          const first = i === 0;
          const circle = (first ? 120 : 92) * s;
          const w = colW * (first ? 1.08 : 1);
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: w }}>
              <div style={{ display: "flex", width: circle, height: circle, borderRadius: circle, background: MEDAL[i], border: `${5 * s}px solid rgba(255,255,255,.85)`, boxShadow: "0 10px 26px rgba(0,0,0,.4)", alignItems: "center", justifyContent: "center", fontFamily: "Anek, AnekBn", fontSize: circle * 0.52, fontWeight: 700, color: C.bg }}>
                {toBn(i + 1)}
              </div>
              <div style={{ display: "flex", marginTop: 12 * s, minHeight: (first ? 44 : 38) * s, alignItems: "center" }}>{names[i]}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 * s }}>
                <span style={{ display: "flex", fontFamily: "Anek, AnekBn", fontSize: (first ? 44 : 36) * s, fontWeight: 700, color: C.accent, lineHeight: 1 }}>{r ? toBn(r.points) : "০"}</span>
                <span style={{ display: "flex", fontSize: (first ? 26 : 22) * s, fontWeight: 700, color: C.muted, marginTop: 6 * s }}>pts</span>
              </div>
              <div style={{ display: "flex", width: "100%", height: lift[i], marginTop: 14 * s, borderRadius: "16px 16px 0 0", background: first ? "rgba(255,212,71,.92)" : "rgba(238,245,239,.16)", border: first ? "none" : "2px solid #2b6b4f", borderBottom: "none", alignItems: "center", justifyContent: "center", fontFamily: "Anek, AnekBn", fontSize: 34 * s, fontWeight: 700, color: first ? C.bg : C.muted }}>
                {["1ST", "2ND", "3RD"][i]}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: format === "story" ? "column" : "row", gap: format === "story" ? 22 : 0, width: "100%", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #1f5a42", paddingTop: 18 * s }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={68 * s} height={68 * s} alt="" />
          <span style={{ display: "flex", fontSize: 28 * s, fontWeight: 700 }}>MatchMind FC</span>
        </div>
        <Img i={cta} scale={s * 0.7} />
      </div>
    </div>
  );
  return new ImageResponse(node, { width, height, fonts: await fonts() });
}
