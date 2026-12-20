// Campaign data for Lentera Pos: a 12-night night-mail and rescue airline.
// The player grows a tiny lantern-lit seaplane route across an island chain:
// contracts pay credits and reputation, upgrades change how the aircraft flies,
// and every night ends with a grade that feeds the season score.

export const SEASON_NIGHTS = 12;
export const SEASON_GOAL = 2600;

export const ISLANDS = [
  { name: "Karang Suar", x: 0.10, y: 0.72, kind: "lighthouse", hue: 42 },
  { name: "Teluk Arang", x: 0.27, y: 0.46, kind: "harbour", hue: 18 },
  { name: "Pulau Kaca", x: 0.43, y: 0.66, kind: "village", hue: 160 },
  { name: "Bukit Kabut", x: 0.56, y: 0.34, kind: "peak", hue: 265 },
  { name: "Muara Lintang", x: 0.70, y: 0.58, kind: "river", hue: 205 },
  { name: "Sarang Camar", x: 0.84, y: 0.30, kind: "cliff", hue: 330 },
  { name: "Dermaga Fajar", x: 0.93, y: 0.68, kind: "runway", hue: 95 },
];

export const WEATHERS = [
  { name: "Clear dusk", wind: 6, gust: 0.15, rain: 0, storm: 0, visibility: 1 },
  { name: "Trade-wind chop", wind: 13, gust: 0.45, rain: 0, storm: 0, visibility: 0.92 },
  { name: "Monsoon squall", wind: 19, gust: 0.85, rain: 0.8, storm: 0.45, visibility: 0.72 },
  { name: "Lantern fog", wind: 8, gust: 0.25, rain: 0.15, storm: 0, visibility: 0.58 },
  { name: "Storm wall", wind: 26, gust: 1.25, rain: 1, storm: 1, visibility: 0.5 },
];

export const CONTRACT_TYPES = [
  {
    id: "mail",
    title: "Lantern Mail Run",
    blurb: "Thread the beacon rings and put the island post down before the lamps go out.",
    rings: 4, drops: 1, pay: 340, rep: 4, risk: "Steady",
  },
  {
    id: "medicine",
    title: "Medicine Drop",
    blurb: "A clinic boat is waiting in the swell. Precision drops pay double reputation.",
    rings: 3, drops: 3, pay: 430, rep: 7, risk: "Precise",
  },
  {
    id: "rescue",
    title: "Storm Rescue",
    blurb: "A fishing crew lit a flare inside the squall. Fast, rough, and worth it.",
    rings: 5, drops: 2, pay: 560, rep: 10, risk: "Dangerous",
  },
  {
    id: "cargo",
    title: "Heavy Cargo Charter",
    blurb: "Crates of lamp oil and rice. The aircraft flies heavy and drinks fuel.",
    rings: 4, drops: 2, pay: 500, rep: 5, risk: "Heavy",
  },
];

export const UPGRADES = [
  {
    id: "engine", name: "Twin Lantern Engine", icon: "✦",
    blurb: "More climb and top speed; stalls arrive later.",
    costs: [220, 380, 620],
  },
  {
    id: "tank", name: "Long-Range Tank", icon: "◍",
    blurb: "Carry more fuel for storm detours and heavy cargo.",
    costs: [180, 320, 540],
  },
  {
    id: "wings", name: "Albatross Wings", icon: "⌒",
    blurb: "Sharper banks, gentler gusts, cleaner ring lines.",
    costs: [200, 350, 580],
  },
  {
    id: "radar", name: "Beacon Radar", icon: "◎",
    blurb: "Objective markers stay honest in fog and rain.",
    costs: [170, 300, 500],
  },
  {
    id: "hull", name: "Teak Hull Plating", icon: "⬢",
    blurb: "Survive hard landings, birds and storm debris.",
    costs: [190, 330, 560],
  },
  {
    id: "cargo", name: "Rescue Winch & Bay", icon: "⚓",
    blurb: "Bigger drop window and bonus pay per crate.",
    costs: [210, 370, 610],
  },
];

export function weatherForNight(night, contractId) {
  if (contractId === "rescue") return WEATHERS[night >= 9 ? 4 : 2];
  const index = [0, 1, 0, 3, 1, 2, 0, 3, 1, 2, 4, 1][night - 1] ?? 0;
  return WEATHERS[index];
}

export function contractsForNight(night) {
  const start = (night - 1) % CONTRACT_TYPES.length;
  return [0, 1, 2].map((offset) => {
    const base = CONTRACT_TYPES[(start + offset) % CONTRACT_TYPES.length];
    const scale = 1 + (night - 1) * 0.09;
    return {
      ...base,
      pay: Math.round(base.pay * scale / 10) * 10,
      rep: base.rep + Math.floor(night / 4),
      from: ISLANDS[(night + offset) % ISLANDS.length].name,
      to: ISLANDS[(night + offset + 2) % ISLANDS.length].name,
    };
  });
}

export function gradeFor(score) {
  if (score >= 92) return { letter: "S", label: "Legend of the Lantern Route" };
  if (score >= 82) return { letter: "A", label: "Master night pilot" };
  if (score >= 70) return { letter: "B", label: "Trusted island courier" };
  if (score >= 55) return { letter: "C", label: "Rough but delivered" };
  if (score >= 40) return { letter: "D", label: "The lamps barely held" };
  return { letter: "E", label: "A night to forget" };
}

export function seasonVerdict(credits, reputation, delivered) {
  const score = credits + reputation * 18 + delivered * 35;
  if (score >= SEASON_GOAL) return "The archipelago lights a lantern in your name.";
  if (score >= SEASON_GOAL * 0.72) return "A respected route, one season from greatness.";
  if (score >= SEASON_GOAL * 0.45) return "The post got through. Barely, but it got through.";
  return "The islands keep waiting for a steadier pilot.";
}

export function compassName(heading) {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(((heading % 360) + 360) % 360 / 45) % 8];
}
