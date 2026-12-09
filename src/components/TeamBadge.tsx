/* eslint-disable @next/next/no-img-element */
type T = { nameEn: string; shortName: string; logoUrl: string | null; color: string };

export function TeamBadge({ team, size = 44 }: { team: T; size?: number }) {
  if (team.logoUrl) {
    return <img src={team.logoUrl} alt={team.nameEn} width={size} height={size} loading="lazy" className="object-contain" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-label={team.nameEn}
      className="inline-flex items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: team.color, fontSize: size * 0.3 }}
    >
      {team.shortName}
    </span>
  );
}
