/**
 * Leave history — the shapes and the PURE helpers (30 Dec 2026).
 * Server: B-V2 `services/leave_history.py` (`/api/leave/hr/history`, `/api/leave/team/history`).
 * Every figure on the page is added up here from the rows shown, so a filter and its totals agree.
 */
import { isAbsence, leaveLabel, whenText, type LeaveApp } from "./leaveModel";

export type Mgr = { id: number; name: string } | null;
export type HistoryRow = LeaveApp & {
  by_month: Record<string, number>; days_in_year: number; manager: Mgr; employee_active: boolean;
};
export type HistoryPerson = { id: number; name: string; code?: string | null; manager: Mgr };
export type HistoryMeta = { year: number; years: number[]; today: string; people: HistoryPerson[]; truncated: boolean };
export type HistoryFilters = { search: string; type: string; status: string; manager: string; month: string };
export type PersonLine = HistoryPerson & {
  active: boolean; months: number[]; total: number; absence: number; waiting: number; rows: HistoryRow[];
};

export const EMPTY_HISTORY: HistoryFilters = { search: "", type: "", status: "", manager: "", month: "" };
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const round = (n: number) => Math.round(n * 100) / 100;
/** "1", "0.5", "" for nothing. */
export const num = (n: number) => (n ? String(round(n)) : "");

function nameHit(p: { name: string; code?: string | null }, search: string): boolean {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${p.name} ${p.code || ""}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

export function filterHistory(rows: HistoryRow[], f: HistoryFilters): HistoryRow[] {
  return rows.filter((r) => (
    (!f.type || leaveLabel(r.leave_type_name) === f.type)
    && (!f.status || r.status === f.status)
    && (!f.manager || String(r.manager?.id ?? 0) === f.manager)
    && (!f.month || !!r.by_month[f.month])
    && nameHit({ name: r.employee_name, code: r.employee_code }, f.search)
  ));
}

/** One line a person: approved days by month, how much of it was unapproved absence, and
 * what still waits. `people` (a manager's team) also lists those who took no leave —
 * unless a filter asks for particular leaves. */
export function personLines(rows: HistoryRow[], people: HistoryPerson[], f: HistoryFilters): PersonLine[] {
  const map = new Map<number, PersonLine>();
  const line = (p: HistoryPerson, active: boolean) => {
    let l = map.get(p.id);
    if (!l) { l = { ...p, active, months: Array(12).fill(0), total: 0, absence: 0, waiting: 0, rows: [] }; map.set(p.id, l); }
    return l;
  };
  if (!f.type && !f.status && !f.month) {
    for (const p of people) {
      if ((!f.manager || String(p.manager?.id ?? 0) === f.manager) && nameHit(p, f.search)) line(p, true);
    }
  }
  for (const r of rows) {
    const l = line({ id: r.employee_id, name: r.employee_name, code: r.employee_code, manager: r.manager }, r.employee_active);
    l.rows.push(r);
    if (r.status === "Pending") l.waiting = round(l.waiting + r.days_in_year);
    if (r.status !== "Approved") continue;
    for (const [m, d] of Object.entries(r.by_month)) {
      const i = Number(m.slice(5)) - 1;
      l.months[i] = round(l.months[i] + d);
    }
    l.total = round(l.total + r.days_in_year);
    if (isAbsence(r.leave_type_name)) l.absence = round(l.absence + r.days_in_year);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function historyTotals(lines: PersonLine[]) {
  const sum = (pick: (l: PersonLine) => number) => round(lines.reduce((s, l) => s + pick(l), 0));
  return {
    days: sum((l) => l.total), absence: sum((l) => l.absence), waiting: sum((l) => l.waiting),
    people: lines.filter((l) => l.total > 0).length,
    months: MONTHS.map((_, i) => sum((l) => l.months[i])),
  };
}

export function managersOf(rows: HistoryRow[], people: HistoryPerson[]): { id: number; name: string }[] {
  const m = new Map<number, string>();
  for (const r of [...rows, ...people]) if (r.manager) m.set(r.manager.id, r.manager.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export const typesOf = (rows: HistoryRow[]) => [...new Set(rows.map((r) => leaveLabel(r.leave_type_name)))].sort();

/** Who decided it, in words. */
export function decidedBy(r: HistoryRow): string {
  const who = [r.rm_decision ? r.rm_decided_by_name || r.rm?.name : null, r.hr_decision ? r.hr_decided_by_name || "HR" : null];
  return who.filter(Boolean).join(", ");
}

export const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;           // never a formula when opened in Excel
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n");

export function peopleCsv(lines: PersonLine[]): string {
  return csv([["Employee", "Emp ID", "Manager", ...MONTHS, "Total days", "Of which unapproved absence", "Waiting for approval"],
    ...lines.map((l) => [l.name, l.code, l.manager?.name, ...l.months, l.total, l.absence, l.waiting])]);
}

export function leavesCsv(rows: HistoryRow[]): string {
  return csv([["Employee", "Emp ID", "Manager", "Leave type", "From", "To", "When", "Days", "Status", "Decided by", "Reason", "Applied on"],
    ...rows.map((r) => [r.employee_name, r.employee_code, r.manager?.name, leaveLabel(r.leave_type_name), r.from_date, r.to_date,
      whenText(r), r.days, r.status, decidedBy(r), r.reason, r.applied_at?.slice(0, 10)])]);
}
