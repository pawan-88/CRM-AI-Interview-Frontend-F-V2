/** Targets for the TA team (24 Dec 2026) — types and the PURE rules of the screen.
 *  Who is on track is decided by the server (`services/ta_targets.py`); nothing here re-counts. */

export type View = "day" | "week" | "month" | "quarter" | "year";
export type Unit = "day" | "week" | "month";
export const UNITS: Unit[] = ["day", "week", "month"];
export const VIEWS: { key: View; label: string }[] = [
  { key: "day", label: "Day" }, { key: "week", label: "Week" }, { key: "month", label: "Month" },
  { key: "quarter", label: "Quarter" }, { key: "year", label: "Year" },
];

export type State = "done" | "on_track" | "behind" | "missed" | "ahead";
export type Progress = {
  target: number | null; actual: number; pct: number | null; state: State | null; to_go: number | null; per_day: number | null;
};
export type Cell = Progress & { since: string | null; parts: Progress[] };
export type Target = Partial<Record<Unit, number>>;
export type TargetSet = Record<string, Target>;
/** One month ahead: what is set there and what it makes for the whole month. */
export type PlanMonth = { month: string; targets: TargetSet; totals: Record<string, number | null> };
export type Month = { key: string; label: string; days: number };
export type Figure = { key: string; label: string; hint: string };
export type Row = {
  user_id: number; name: string; figures: Record<string, Cell>; plan: PlanMonth[];
  with_target: number; done: number; behind: number;
};
export type Board = {
  view: View; from: string; to: string; label: string; running: boolean; today: string; previous: string; next: string | null;
  working_days: number; working_days_left: number; parts: { label: string; off: boolean; running: boolean; future: boolean }[];
  figures: Figure[]; rows: Row[]; totals: Record<string, { target: number | null; actual: number | null; people: number }>;
  whole_team: boolean; can_set: boolean; months: Month[];
};
export type Mine = {
  has_targets: boolean; figures: (Figure & Record<Unit, Progress>)[]; set_by?: string | null; since?: string;
  coming?: { label: string; words: string }[]; works_today?: boolean; labels?: Record<Unit, string>;
};

export const STATE_WORDS: Record<State, string> = {
  done: "Reached", on_track: "On track", behind: "Behind", missed: "Missed", ahead: "Still to come",
};

/** The figures worth a column: those somebody has a target on in this period. */
export function targetedFigures(b: Board): Figure[] {
  return b.figures.filter((f) => b.totals[f.key]?.target != null);
}

export type Draft = Partial<Record<Unit, string>>;

export const draftOf = (t: Target | null | undefined): Draft =>
  Object.fromEntries(Object.entries(t || {}).map(([u, n]) => [u, String(n)]));

const whole = (s: string | undefined) => (s && /^\d+$/.test(s.trim()) ? Number(s.trim()) : null);

/** What a blank box will mean — the server's rule on a normal five-day week. */
export function workedOut(row: Draft | undefined, unit: Unit, monthDays: number): number | null {
  const [d, w, m] = UNITS.map((u) => whole(row?.[u]));
  let n: number | null = null;
  if (unit === "month") n = w ? (w * monthDays) / 5 : d ? d * monthDays : null;
  else if (unit === "week") n = d ? d * 5 : m ? (m * 5) / monthDays : null;
  else n = w ? w / 5 : m ? m / monthDays : null;
  return n != null && n >= 1 ? Math.floor(n + 0.5) : null;
}

/** One row of the form as numbers, or why it cannot be sent. */
export function parseDraft(row: Draft): { target: Target; problem: string | null } {
  const target: Target = {};
  for (const u of UNITS) {
    const text = (row[u] || "").trim();
    if (!text) continue;
    const n = whole(text);
    if (!n || n > 5000) return { target, problem: "type a whole number from 1 to 5000, or leave it blank" };
    target[u] = n;
  }
  for (const [small, big] of [["day", "week"], ["week", "month"], ["day", "month"]] as [Unit, Unit][]) {
    if (target[small] && target[big] && target[small]! > target[big]!) return { target, problem: `the ${small} target is more than the ${big} target` };
  }
  return { target, problem: null };
}

/** "Jan 2027" · "Jan – Jun 2027" · "Dec 2026 – Mar 2027" (labels are "Jan 2027"). */
export function rangeLabel(from: Month, to: Month): string {
  if (from.key === to.key) return from.label;
  const [a, ya] = from.label.split(" ");
  return ya === to.label.split(" ")[1] ? `${a} – ${to.label}` : `${from.label} – ${to.label}`;
}

/** The quick choices for the months, as places in `months` (to = null: until RMG changes it). */
export type Range = { from: number; to: number | null };
export function quickRanges(months: Month[]): { label: string; range: Range }[] {
  const upTo = (n: number) => Math.min(n, months.length - 1);
  const march = months.findIndex((m, i) => i > 0 && m.key.endsWith("-03"));
  return [
    { label: "This month", range: { from: 0, to: 0 } },
    { label: "Next month", range: { from: 1, to: 1 } },
    { label: "Next 3 months", range: { from: 1, to: upTo(3) } },
    { label: "Next 6 months", range: { from: 1, to: upTo(6) } },
    ...(march > 0 ? [{ label: "Till financial year end", range: { from: 0, to: march } }] : []),
    { label: "From now, until I change it", range: { from: 0, to: null } },
  ];
}

export const sameTarget = (a: Target | undefined, b: Target | undefined) => UNITS.every((u) => (a?.[u] ?? null) === (b?.[u] ?? null));

/** A target in words: "10 a day, 40 a week" or "no target". */
export function targetWords(t: Target | undefined): string {
  const said = UNITS.filter((u) => t?.[u]).map((u) => `${t![u]} a ${u}`);
  return said.length ? said.join(", ") : "no target";
}

/** A month's total in the "different per month" table: typed, worked out, or nothing. */
export function monthTotal(row: Draft, days: number): number | null {
  return whole(row.month) ?? workedOut(row, "month", days);
}

/** "5 left" / "5 left · 3 a day" / "2 over" — the line under a figure. */
export function goLine(p: Progress): string {
  if (p.target == null) return "";
  if (!p.to_go) return p.actual > p.target ? `${p.actual - p.target} over` : "Reached";
  return `${p.to_go} ${p.state === "missed" ? "short" : "left"}${p.per_day ? ` · ${p.per_day} a day` : ""}`;
}
