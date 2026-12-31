/**
 * Team-builder scoring (ARCHITECTURE.md §8). Pure functions, no I/O, so the
 * same code runs on the server (generating suggestions) and in the browser
 * (live warnings while an admin edits).
 *
 * Per-team score, 0–100:
 *   shared subject interests 35% · overlapping free time 30% ·
 *   school-level spread 15% · role coverage 10% · time-zone closeness 10%
 */

export type Level = "middle" | "high" | "college";
export type Role = "lead_researcher" | "writer" | "builder" | "presenter";

export type Candidate = {
  id: string;
  name: string;
  subjects: string[];
  freeSlots: string[];
  level: Level | null;
  role: Role | null;
  timezone: string | null;
  age: number | null;
};

export type Arrangement = string[][]; // teams of student ids

const ROLES: Role[] = ["lead_researcher", "writer", "builder", "presenter"];

/** Rough UTC offsets (hours) for the onboarding time-zone list. */
const TZ_OFFSET: Record<string, number> = {
  "Asia/Kolkata": 5.5,
  "Asia/Dhaka": 6,
  "Asia/Karachi": 5,
  "Asia/Dubai": 4,
  "Europe/London": 0,
  "America/New_York": -5,
  "America/Los_Angeles": -8,
};

function overlapCount<T>(lists: T[][]): number {
  if (!lists.length) return 0;
  const [first, ...rest] = lists;
  return first.filter((x) => rest.every((l) => l.includes(x))).length;
}

/** Slots (e.g. "Tue-Evening") that every member is free in. */
export function sharedSlots(members: Candidate[]): string[] {
  if (!members.length) return [];
  const [first, ...rest] = members;
  return first.freeSlots.filter((s) => rest.every((m) => m.freeSlots.includes(s)));
}

function subjectScore(members: Candidate[]): number {
  if (members.length < 2) return 0;
  // Fraction of member pairs that share at least one subject, plus a bonus
  // for a subject the whole team shares.
  let pairs = 0;
  let sharing = 0;
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      pairs++;
      if (members[i].subjects.some((s) => members[j].subjects.includes(s))) sharing++;
    }
  }
  const all = overlapCount(members.map((m) => m.subjects)) > 0 ? 1 : 0;
  return 0.7 * (sharing / pairs) + 0.3 * all;
}

function timeScore(members: Candidate[]): number {
  const n = sharedSlots(members).length;
  return n === 0 ? 0 : Math.min(1, n / 3);
}

/** Middle and college never mix; middle+high and high+college are fine. */
function levelScore(members: Candidate[]): number {
  const levels = new Set(members.map((m) => m.level).filter(Boolean));
  if (levels.has("middle") && levels.has("college")) return 0;
  return levels.size <= 1 ? 1 : 0.7;
}

function roleScore(members: Candidate[]): number {
  const covered = new Set(members.map((m) => m.role).filter(Boolean));
  return covered.size / Math.min(ROLES.length, Math.max(members.length, 1));
}

function tzScore(members: Candidate[]): number {
  const offsets = members.map((m) => TZ_OFFSET[m.timezone ?? ""] ?? 5.5);
  const spread = Math.max(...offsets) - Math.min(...offsets);
  return Math.max(0, 1 - spread / 6);
}

export type TeamScore = {
  total: number;
  parts: { subjects: number; time: number; level: number; roles: number; timezone: number };
};

export function scoreTeam(members: Candidate[]): TeamScore {
  const parts = {
    subjects: subjectScore(members),
    time: timeScore(members),
    level: levelScore(members),
    roles: roleScore(members),
    timezone: tzScore(members),
  };
  const total =
    35 * parts.subjects + 30 * parts.time + 15 * parts.level + 10 * parts.roles + 10 * parts.timezone;
  return { total: Math.round(total), parts };
}

/** Live warnings for the editor (ARCHITECTURE.md §8). */
export function teamWarnings(members: Candidate[]): string[] {
  const w: string[] = [];
  if (members.length < 3) w.push("Fewer than 3 members");
  if (members.length > 4) w.push("More than 4 members");
  if (members.length >= 2 && sharedSlots(members).length === 0) w.push("No shared free time");
  const ages = members.map((m) => m.age).filter((a): a is number => a !== null);
  if (ages.length >= 2 && Math.max(...ages) - Math.min(...ages) > 4) w.push("Age gap over 4 years");
  if (levelScore(members) === 0) w.push("Mixes middle school and college");
  return w;
}

export function scoreArrangement(arr: Arrangement, byId: Map<string, Candidate>): number {
  if (!arr.length) return 0;
  const scores = arr.map((t) => scoreTeam(t.map((id) => byId.get(id)!).filter(Boolean)).total);
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}

/** Team sizes for n students: as many 4s as possible, never under 3. */
export function teamSizes(n: number): number[] {
  if (n < 3) return n ? [n] : [];
  // 5 can't be split without a team of 2, so it stays one team.
  const teams = n === 5 ? 1 : Math.ceil(n / 4);
  const sizes = Array(teams).fill(Math.floor(n / teams));
  for (let i = 0; i < n % teams; i++) sizes[i]++;
  return sizes;
}

/** Deterministic PRNG so "regenerate" with a new seed gives new options. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1_000_000) / 1_000_000;
  };
}

/**
 * Greedy seeding + pairwise-swap hill climbing. Fast enough for a few hundred
 * students in the request. Returns `count` distinct arrangements, best first.
 */
export function suggestArrangements(
  candidates: Candidate[],
  count = 3,
  seed = Date.now(),
): { arrangement: Arrangement; score: number }[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const sizes = teamSizes(candidates.length);
  const results: { arrangement: Arrangement; score: number }[] = [];
  const seen = new Set<string>();

  for (let attempt = 0; attempt < count * 4 && results.length < count; attempt++) {
    const rand = rng(seed + attempt * 7919);
    const order = [...candidates].sort(() => rand() - 0.5);
    // Group by level first so middle and college students rarely start together.
    order.sort((a, b) => (a.level ?? "").localeCompare(b.level ?? ""));
    let idx = 0;
    const arr: Arrangement = sizes.map((size) => order.slice(idx, (idx += size)).map((c) => c.id));

    let best = scoreArrangement(arr, byId);
    for (let iter = 0; iter < 400; iter++) {
      const a = Math.floor(rand() * arr.length);
      const b = Math.floor(rand() * arr.length);
      if (a === b) continue;
      const i = Math.floor(rand() * arr[a].length);
      const j = Math.floor(rand() * arr[b].length);
      [arr[a][i], arr[b][j]] = [arr[b][j], arr[a][i]];
      const s = scoreArrangement(arr, byId);
      if (s >= best) best = s;
      else [arr[a][i], arr[b][j]] = [arr[b][j], arr[a][i]];
    }

    const key = arr.map((t) => [...t].sort().join(",")).sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ arrangement: arr.map((t) => [...t]), score: best });
  }
  return results.sort((x, y) => y.score - x.score);
}

/** Give each member a team role: their preference first, then fill gaps. */
export function assignRoles(members: Candidate[]): Map<string, Role> {
  const out = new Map<string, Role>();
  const taken = new Set<Role>();
  for (const m of members) {
    if (m.role && !taken.has(m.role)) {
      out.set(m.id, m.role);
      taken.add(m.role);
    }
  }
  for (const m of members) {
    if (out.has(m.id)) continue;
    const free = ROLES.find((r) => !taken.has(r)) ?? m.role ?? "builder";
    out.set(m.id, free);
    taken.add(free);
  }
  return out;
}

/** "Tue-Evening" → "Tuesdays, 6 pm" for the team's check-in time. */
export function describeSlot(slot: string | undefined): string | null {
  if (!slot) return null;
  const [day, part] = slot.split("-");
  const days: Record<string, string> = {
    Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays",
    Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays",
  };
  const time: Record<string, string> = { Morning: "10 am", Afternoon: "3 pm", Evening: "6 pm" };
  return `${days[day] ?? day}, ${time[part] ?? part}`;
}
