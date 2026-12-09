/* eslint-disable @next/next/no-img-element */
type T = { nameEn: string; shortName: string; logoUrl: string | null; color: string };

/** Club crest: the uploaded logo, or a shield in the club colour with its short name. */
export function TeamBadge({ team, size = 44 }: { team: T; size?: number }) {
  if (team.logoUrl) {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-chalk/95" style={{ width: size, height: size, padding: Math.max(2, Math.round(size * 0.09)) }}>
        <img src={team.logoUrl} alt={team.nameEn} loading="lazy" className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 40 44" role="img" aria-label={team.nameEn} className="shrink-0">
      <path d="M20 1.5 37 7v13.5c0 11-7.4 18.6-17 22-9.6-3.4-17-11-17-22V7z" fill={team.color} stroke="rgba(238,245,239,.85)" strokeWidth="1.6" />
      <path d="M20 1.5 37 7v13.5c0 11-7.4 18.6-17 22z" fill="rgba(0,0,0,.18)" />
      <text x="20" y="25.5" textAnchor="middle" fontFamily="Anek Bangla, Hind Siliguri, sans-serif" fontWeight="800" fontSize="11" fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.35)", strokeWidth: 2 }}>
        {team.shortName}
      </text>
    </svg>
  );
}
