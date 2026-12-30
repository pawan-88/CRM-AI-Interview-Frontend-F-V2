/**
 * Leave balances — the shapes and the PURE helpers (30 Dec 2026, "like Keka").
 * Server: B-V2 `services/leave_profile.py` (`/api/leave/hr/balances`, `/api/leave/hr/employees/{id}`).
 * Used by Leave Desk ▸ Balances and Employees ▸ person ▸ Leave.
 */
import { isAbsence, leaveLabel, type LeaveCard, type LeaveSummary } from "./leaveModel";
import { cell, num, type HistoryRow } from "./leaveHistoryModel";

/** credited + carried + adjusted − taken − other_used = balance */
export type BalanceCard = LeaveCard & {
  old: boolean; credited: number; adjusted: number; other_used: number; closed: boolean; lapsed: number;
  carried_out: number; will_lapse: number; next_credit: { date: string; days: number } | null;
};
export type Person = {
  id: number; name: string; code?: string | null; is_active: boolean; designation?: string | null; department?: string | null;
  employment_type?: string | null; joined?: string | null; last_working_day?: string | null;
};
type Mgr = { id: number; name: string } | null;
export type LeaveBrief = { from_date: string; to_date: string; days: number | null; leave_type_name: string;
  leave_period_type: string; half_day_part?: string | null } | null;
export type BalanceRow = Person & {
  policy: LeaveSummary["policy"]; reporting_manager: Mgr; cards: BalanceCard[]; last_leave: LeaveBrief; next_leave: LeaveBrief; away_today: boolean;
};
export type BalanceMeta = { year: number; years: number[]; today: string; uncovered: number; total: number };
export type LedgerLine = { id: number; leave_type_id: number; leave_type_name: string; kind: string; amount: number | null;
  balance_after: number | null; note: string | null; at: string | null };
export type PersonLeave = {
  employee: Person; policy: LeaveSummary["policy"]; reporting_manager: Mgr; year: number; years: number[]; today: string;
  cards: BalanceCard[]; applications: HistoryRow[]; ledger: LedgerLine[]; project_leave?: LeaveSummary["project_leave"];
  stats: { taken: number; waiting: number; unpaid: number; by_month: number[]; by_weekday: number[]; by_type: { name: string; days: number }[] };
};
export type BalanceFilters = { search: string; policy: string; department: string; manager: string; show: string };

export const EMPTY_BALANCE: BalanceFilters = { search: "", policy: "", department: "", manager: "", show: "" };
export const SHOW: [string, string][] = [["", "Everyone"], ["left", "Has leave left"], ["none", "No leave left"],
  ["absence", "Unapproved absence"], ["waiting", "Waiting for approval"], ["away", "Away today"]];

const round = (n: number) => Math.round(n * 100) / 100;
const sum = (cards: BalanceCard[], pick: (c: BalanceCard) => number | null | undefined) => round(cards.reduce((s, c) => s + (pick(c) || 0), 0));
/** Days a person can still take; a finished year has none. */
export const leftOf = (r: { cards: BalanceCard[] }) => sum(r.cards, (c) => (c.old || c.closed ? 0 : c.available));
export const absenceOf = (r: { cards: BalanceCard[] }) => sum(r.cards, (c) => (isAbsence(c.name) ? c.taken : 0));
const waitingOf = (r: { cards: BalanceCard[] }) => sum(r.cards, (c) => c.pending);

export function filterBalances(rows: BalanceRow[], f: BalanceFilters): BalanceRow[] {
  const words = f.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    const text = `${r.name} ${r.code || ""} ${r.designation || ""}`.toLowerCase();
    return words.every((w) => text.includes(w))
      && (!f.policy || String(r.policy?.id ?? 0) === f.policy) && (!f.department || r.department === f.department)
      && (!f.manager || String(r.reporting_manager?.id ?? 0) === f.manager)
      && (f.show === "left" ? leftOf(r) > 0 : f.show === "none" ? leftOf(r) <= 0 : f.show === "absence" ? absenceOf(r) > 0
        : f.show === "waiting" ? waitingOf(r) > 0 : f.show === "away" ? r.away_today : true);
  });
}

export function balanceTotals(rows: BalanceRow[]) {
  const add = (pick: (r: BalanceRow) => number) => round(rows.reduce((s, r) => s + pick(r), 0));
  return {
    left: add(leftOf), absence: add(absenceOf), waiting: add(waitingOf), away: rows.filter((r) => r.away_today).length,
    taken: add((r) => sum(r.cards, (c) => (isAbsence(c.name) ? 0 : c.taken))), lapse: add((r) => sum(r.cards, (c) => c.will_lapse || c.lapsed)),
  };
}

/** The columns: every leave type on screen, unapproved absence last. */
export function balanceTypes(rows: BalanceRow[]): string[] {
  const names = [...new Set(rows.flatMap((r) => r.cards.map((c) => leaveLabel(c.name))))];
  return names.sort((a, b) => Number(isAbsence(a)) - Number(isAbsence(b)));
}
export const cardOf = (r: { cards: BalanceCard[] }, type: string) => r.cards.find((c) => leaveLabel(c.name) === type);

export function optionsOf(rows: BalanceRow[]) {
  const pairs = (pick: (r: BalanceRow) => { id: number; name: string } | null) => [...new Map(rows.flatMap((r) => { const v = pick(r); return v ? [[v.id, v.name] as const] : []; }))]
    .map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  return { policies: pairs((r) => r.policy), managers: pairs((r) => r.reporting_manager),
    departments: [...new Set(rows.map((r) => r.department).filter(Boolean) as string[])].sort() };
}

/** How the balance came about, only the lines that are not zero. */
export function cardLines(c: BalanceCard): { label: string; value: string }[] {
  const lines: [string, number, string][] = [
    ["Credited", c.credited, "+"], ["Carried from last year", c.carried, "+"], ["Changed by HR", c.adjusted, c.adjusted > 0 ? "+" : "−"],
    ["Taken", c.taken, "−"], ["Used elsewhere", c.other_used, "−"], ["Waiting for approval", c.pending, "−"],
  ];
  return lines.filter(([l, v]) => v !== 0 || l === "Credited" || l === "Taken")
    .map(([label, v, sign]) => ({ label, value: v ? `${sign}${num(Math.abs(v))}` : "0" }));
}

export const day = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };

/** What happens next to this balance (or, for a finished year, what happened). */
export function cardFuture(c: BalanceCard, year: number): string | null {
  if (c.unlimited) return null;
  if (c.closed) {
    const parts = [c.lapsed ? `${num(c.lapsed)} lapsed` : "", c.carried_out ? `${num(c.carried_out)} moved to ${year + 1}` : ""].filter(Boolean);
    return parts.length ? parts.join(" · ") : null;
  }
  if (c.old) return "Not part of the leave policy any more";
  const parts = [c.next_credit?.days ? `Next credit: ${num(c.next_credit.days)} on ${day(c.next_credit.date)}` : "",
    c.will_lapse ? `${num(c.will_lapse)} lapses on 31 Dec if not used` : ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

const KIND: Record<string, string> = { Accrual: "Credited", Carry_Forward: "Carried forward", Lapse: "Lapsed", Consumption: "Leave taken",
  Adjustment: "Changed", Comp_Off_Credit: "Comp-off earned" };
export const kindWords = (k: string) => KIND[k] || k.replace(/_/g, " ");

export function balancesCsv(rows: BalanceRow[], types: string[]): string {
  const head = ["Employee", "Emp ID", "Designation", "Department", "Manager", "Leave policy", "Joined",
    ...types.flatMap((t) => ["Credited", "Carried", "Changed by HR", "Taken", "Waiting", "Left"].map((h) => `${t} — ${h}`))];
  return [head, ...rows.map((r) => [r.name, r.code, r.designation, r.department, r.reporting_manager?.name, r.policy?.name, r.joined,
    ...types.flatMap((t) => { const c = cardOf(r, t); return c ? [c.credited, c.carried, c.adjusted, c.taken, c.pending, c.unlimited ? "No limit" : c.closed ? c.balance : c.available] : Array(6).fill(""); })])]
    .map((l) => l.map(cell).join(",")).join("\r\n");
}
