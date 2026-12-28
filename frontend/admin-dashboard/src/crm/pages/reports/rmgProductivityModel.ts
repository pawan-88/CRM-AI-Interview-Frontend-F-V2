/** Reports ▸ RMG Productivity — types and PURE helpers (24 Dec 2026).
 *
 * Every figure comes from `GET /api/reports/rmg-productivity`; nothing here
 * counts anything. `null` is "Orbit has no record of it", never 0.
 */
export type Metric = {
  key: string; section: string; label: string; hint: string; rule: "sum" | "end" | "avg"; good: "up" | "down" | "flat";
  unit: string | null; manual: boolean; can_add: boolean; team_only: boolean;
  value: number | null; previous: number | null; change: number | null; to_date: number | null;
  in_orbit: number | null; added: { user_id: number; name: string; n: number }[]; rows: number; sub: string | null;
  from: string | null; available: boolean; since: string | null;
};
export type Ratio = {
  key: string; label: string; num: string; den: string; value: number | null; previous: number | null;
  change: number | null; to_date: number | null; of: [number | null, number | null];
};
export type TrendRow = { month: string; label: string } & Record<string, number | null | string>;
export type Person = { user_id: number; name: string; is_rmg: boolean; /** Admin put this name in the list. */ put_in?: boolean; figures: Record<string, number | null> };
export type Entry = {
  user_id: number; name: string; numbers: Record<string, number>; notes: Record<string, string>;
  saved_by: string | null; saved_at: string | null;
};
export type Report = {
  month: string; label: string; previous_label: string; since_label: string; running: boolean; as_of: string;
  current_month: string; person_id: number | null; person: string | null;
  sections: { key: string; label: string }[]; metrics: Metric[]; ratios: Ratio[]; trend: TrendRow[]; people: Person[];
  reasons: { total: number; sides: Record<string, number>; items: { reason: string; count: number; sides: Record<string, number>; share: number | null }[] };
  note_fields: { key: string; label: string }[]; entries: Entry[]; can_add_for: number[];
  can_manage_names?: boolean;
};
/** One name of "Manage names" (Admin / CEO). */
export type NameRow = {
  user_id: number; name: string; is_rmg: boolean; login_off: boolean;
  /** Orbit puts this name in by itself (RMG role, or screened a candidate). */
  automatic: boolean; shown: boolean; screened: number;
};
export type NamesPage = { people: NameRow[]; others: { user_id: number; name: string }[]; since: string };
export type Detail = {
  metric: string; label: string; hint: string; scope: Scope; rule: string; unit: string | null; total: number | null;
  openings: boolean; period: string; added: { month: string; name: string; n: number }[];
  rows: {
    title: string; path: string | null; position: string | null; customer: string | null; id: number; kind: string;
    on: string; n: number; note: string | null; by: string | null;
  }[];
};
export type Attention = { key: string; label: string; hint: string; count: number; path: string };
export type Scope = "month" | "previous" | "to_date";
export type Ask = { metric: string; scope: Scope };

/** The candidate's road, in the sheet's order. */
export const FUNNEL = ["screened", "submitted", "shortlisted", "customer_interviews", "selected", "offers", "onboarded"] as const;

/** PURE — "2026-01" + -1 → "2025-12". */
export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const i = y * 12 + (m - 1) + by;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** PURE — a figure as it is printed; null is a dash, never 0. */
export function show(v: number | null | undefined, unit?: string | null): string {
  if (v == null) return "—";
  const n = v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return unit === "%" ? `${n}%` : unit === "days" ? `${n} days` : n;
}

/** PURE — "+12" / "−3" / "0"; null when one of the two months has no record. */
export function changeText(c: number | null, unit?: string | null): string {
  if (c == null) return "—";
  const n = Math.abs(c).toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return `${c > 0 ? "+" : c < 0 ? "−" : ""}${n}${unit === "%" ? " pts" : ""}`;
}

/** PURE — is this movement an improvement? */
export function moveTone(good: Metric["good"], change: number | null): "better" | "worse" | "same" {
  if (!change || good === "flat") return "same";
  return (change > 0) === (good === "up") ? "better" : "worse";
}

/** PURE — why a figure is a dash, in words. */
export function whyBlank(m: Metric): string {
  if (m.value != null) return "";
  if (!m.available) return "Orbit has no record for this month";
  if (m.manual) return "Not added yet";
  return m.rule === "avg" ? "Nothing to average in this month" : "Not available";
}

/** PURE — "15 in Orbit + 25 added by Amit Yadav". */
export function madeOf(m: Metric): string | null {
  if (!m.added.length) return null;
  const by = m.added.map((a) => `${a.n} added by ${a.name}`).join(" + ");
  return m.manual ? by : `${m.in_orbit ?? 0} in Orbit + ${by}`;
}

/** PURE — the funnel's steps, bar width against the biggest step. */
export function funnelOf(metrics: Metric[]) {
  const by = Object.fromEntries(metrics.map((m) => [m.key, m]));
  const steps = FUNNEL.map((k) => by[k]).filter(Boolean) as Metric[];
  const top = Math.max(...steps.map((s) => s.value || 0), 1);
  return steps.map((m, i) => {
    const prev = i ? steps[i - 1].value : null;
    return {
      metric: m, width: Math.round(((m.value || 0) / top) * 100),
      ofPrev: prev && m.value != null ? Math.round((m.value / prev) * 100) : null,
      prevLabel: i ? steps[i - 1].label : null,
    };
  });
}

/** PURE — where "to date" cannot reach back to 1 April, said once for the table. */
export function sinceText(r: Pick<Report, "metrics" | "since_label">): string | null {
  const groups = new Map<string, string[]>();
  for (const m of r.metrics) if (m.since && m.to_date != null) groups.set(m.since, [...(groups.get(m.since) || []), m.label.toLowerCase()]);
  if (!groups.size) return null;
  const sorted = [...groups].sort((a, b) => b[1].length - a[1].length);
  const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const [main, ...rest] = sorted;
  return `Orbit's record starts after ${r.since_label} for some rows, so their "to date" starts on ${day(main[0])}`
    + (rest.length ? `, except ${rest.map(([d, l]) => `${l.join(", ")} (${day(d)})`).join("; ")}` : "") + ".";
}

export type Note = { tone: "good" | "warn"; text: string; metric: string };
/** PURE — plain points for the review, from the figures alone. */
export function notesFor(r: Report): Note[] {
  const by = Object.fromEntries(r.metrics.map((m) => [m.key, m]));
  const v = (k: string) => by[k]?.value ?? null;
  const out: Note[] = [];
  const share = (a: number | null, b: number | null) => (a != null && b ? Math.round((a / b) * 100) : null);
  const rejected = share(v("rejected"), v("screened"));
  if (v("onboarded")) out.push({ tone: "good", metric: "onboarded", text: `${v("onboarded")} candidate${v("onboarded") === 1 ? "" : "s"} joined in ${r.label}.` });
  // A running month against a whole one says nothing, so moves wait for its end.
  if (!r.running) {
    for (const k of ["submitted", "screened", "open_end", "bench"]) {
      const m = by[k];
      if (!m || !m.previous || m.change == null || Math.abs(m.change) / m.previous < 0.2) continue;
      const tone = moveTone(m.good, m.change);
      if (tone !== "same") out.push({ tone: tone === "better" ? "good" : "warn", metric: k, text: `${m.label}: ${show(m.value)} against ${show(m.previous)} in ${r.previous_label}.` });
    }
  }
  if (v("submitted") && v("selected") === 0) out.push({ tone: "warn", metric: "submitted", text: `${v("submitted")} submitted to customers and nobody selected yet.` });
  if (rejected != null && rejected >= 50) out.push({ tone: "warn", metric: "rejected", text: `${v("rejected")} profiles rejected against ${v("screened")} screened — top reason: ${r.reasons.items[0]?.reason || "not written"}.` });
  if (v("bench_long")) out.push({ tone: "warn", metric: "bench_long", text: `${v("bench_long")} of ${v("bench")} on the bench are there for more than 60 days.` });
  if (v("ending")) out.push({ tone: "warn", metric: "ending", text: `${v("ending")} deployed ${v("ending") === 1 ? "person's project ends" : "people's projects end"} within 90 days.` });
  if (v("dropouts")) out.push({ tone: "warn", metric: "dropouts", text: `${v("dropouts")} dropped out after the offer.` });
  return out.slice(0, 6);
}

/** PURE — what the form sends: a blank is "remove", 0 is a real 0. */
export function entryNumbers(draft: Record<string, string>): { numbers: Record<string, number | null>; problem: string | null } {
  const numbers: Record<string, number | null> = {};
  for (const [k, raw] of Object.entries(draft)) {
    const t = raw.trim();
    if (!t) { numbers[k] = null; continue; }
    if (!/^\d{1,4}$/.test(t)) return { numbers: {}, problem: "Type whole numbers only, 0 to 9999" };
    numbers[k] = Number(t);
  }
  return { numbers, problem: null };
}

/** PURE — what Save sends: names taken out, and names put in that Orbit would not list itself. */
export function namesPayload(rows: NameRow[]): { hidden: number[]; added: number[] } {
  return {
    hidden: rows.filter((r) => r.automatic && !r.shown).map((r) => r.user_id),
    added: rows.filter((r) => !r.automatic && r.shown).map((r) => r.user_id),
  };
}

/** PURE — did the ticks change against what the server sent? */
export function namesChanged(was: NameRow[], now: NameRow[]): boolean {
  return JSON.stringify(namesPayload(was)) !== JSON.stringify(namesPayload(now));
}

/** The people worth a card or a row: the whole RMG team, and anyone else only when
 *  they did something this month (they stay in the picker for other months). */
export function peopleShown(people: Person[], picked: number | null = null): Person[] {
  return people.filter((p) => p.is_rmg || p.put_in || p.user_id === picked || Object.values(p.figures).some((v) => (v || 0) > 0));
}
