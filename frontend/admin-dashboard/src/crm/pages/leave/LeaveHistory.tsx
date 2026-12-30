/**
 * Leave history (30 Dec 2026, user ask): who took how much leave, month by month.
 * One view for both readers — HR (Leave Desk ▸ Leave history, everyone) and a reporting
 * manager (Leave ▸ Team leave history, their own people). The server decides who is in it.
 */
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Download, List, Search, Users } from "lucide-react";
import { crmGet } from "../../api";
import { useSessionState } from "../../lib/pageState";
import { ErrorBox, inputCls } from "../../components/ui";
import { LoadingBlock, Panel } from "../employee/parts";
import { RequestRow } from "./MyLeaveDesk";
import { STATUS_LOOK, absenceText, fmtDays, leaveLabel, whenText } from "./leaveModel";
import {
  EMPTY_HISTORY, MONTHS, decidedBy, filterHistory, historyTotals, leavesCsv, managersOf, num, peopleCsv, personLines, typesOf,
  type HistoryMeta, type HistoryRow,
} from "./leaveHistoryModel";

const STATUSES = ["Approved", "Pending", "Rejected", "Cancelled"];
const PAGE = 50;

export function saveCsv(text: string, name: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LeaveHistoryView({ mode }: { mode: "hr" | "manager" }) {
  const base = mode === "hr" ? "/api/leave/hr/history" : "/api/leave/team/history";
  const [year, setYear] = useSessionState<number>(`leave.history.${mode}.year`, new Date().getFullYear());
  const [view, setView] = useSessionState<"people" | "leaves">(`leave.history.${mode}.view`, "people");
  const [f, setF] = useSessionState(`leave.history.${mode}`, EMPTY_HISTORY);
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [meta, setMeta] = useState<HistoryMeta | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [tick, setTick] = useState(0);
  const set = (patch: Partial<typeof f>) => { setF((o) => ({ ...o, ...patch })); setShown(PAGE); setOpen(null); };
  const retry = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let alive = true;
    setError(""); setRows(null);
    crmGet<HistoryRow[]>(`${base}?year=${year}`)
      .then((r) => { if (alive) { setRows(r.data || []); setMeta(r.meta as unknown as HistoryMeta); } })
      .catch((e) => { if (alive) setError((e as Error).message); });
    return () => { alive = false; };
  }, [base, year, tick]);

  const people = useMemo(() => meta?.people || [], [meta]);
  const filtered = useMemo(() => filterHistory(rows || [], f), [rows, f]);
  const lines = useMemo(() => personLines(filtered, people, f), [filtered, people, f]);
  const total = useMemo(() => historyTotals(lines), [lines]);
  const types = useMemo(() => typesOf(rows || []), [rows]);
  const managers = useMemo(() => managersOf(rows || [], people), [rows, people]);
  const filtering = Object.values(f).some(Boolean);
  const count = view === "people" ? lines.length : filtered.length;
  const years = meta?.years?.includes(year) ? meta.years : [year, ...(meta?.years || [])];

  if (error) return <ErrorBox error={error} onRetry={retry} />;
  return (
    <Panel title={mode === "hr" ? "Leave history" : "Team leave history"}
      subtitle={mode === "hr" ? "Everyone's leave, month by month. Click a person to see each leave."
        : "The leave of the people under you, month by month. Click a person to see each leave."}
      action={(
        <button type="button" disabled={!count}
          onClick={() => saveCsv(view === "people" ? peopleCsv(lines) : leavesCsv(filtered), `leave-history-${year}${view === "people" ? "" : "-all-leaves"}.csv`)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2 disabled:opacity-50">
          <Download size={14} /> Download
        </button>
      )}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className={`${inputCls} !w-28`} value={year} aria-label="Year"
          onChange={(e) => { setYear(Number(e.target.value)); set({ month: "" }); }}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <div className="inline-flex rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Show">
          {([["people", "By person", Users], ["leaves", "Every leave", List]] as const).map(([k, l, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={view === k} onClick={() => { setView(k); setShown(PAGE); }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${view === k ? "bg-surface-1 text-primary shadow-raised" : "text-secondary"}`}>
              <Icon size={13} />{l}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} !w-56 pl-8`} placeholder="Name or Emp ID" value={f.search} onChange={(e) => set({ search: e.target.value })} />
        </div>
        <select className={`${inputCls} !w-36`} value={f.month} onChange={(e) => set({ month: e.target.value })} aria-label="Month">
          <option value="">Every month</option>
          {MONTHS.map((m, i) => <option key={m} value={`${year}-${String(i + 1).padStart(2, "0")}`}>{m} {year}</option>)}
        </select>
        <select className={`${inputCls} !w-44`} value={f.type} onChange={(e) => set({ type: e.target.value })} aria-label="Leave type">
          <option value="">Every leave type</option>
          {types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className={`${inputCls} !w-36`} value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          <option value="">Every status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {managers.length > 1 && (
          <select className={`${inputCls} !w-48`} value={f.manager} onChange={(e) => set({ manager: e.target.value })} aria-label="Manager">
            <option value="">Every manager</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        {filtering && <button type="button" onClick={() => set(EMPTY_HISTORY)} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Clear</button>}
      </div>

      {!rows ? <LoadingBlock /> : (
        <>
          <p className="mb-3 text-sm text-secondary">
            <b className="text-primary">{fmtDays(total.days)}</b> approved · {total.people} {total.people === 1 ? "person" : "people"}
            {total.absence > 0 && <> · <span className="font-semibold text-rose-600 dark:text-rose-400">{fmtDays(total.absence)} unapproved absence</span></>}
            {total.waiting > 0 && <> · <span className="font-semibold text-amber-700 dark:text-amber-300">{fmtDays(total.waiting)} waiting for approval</span></>}
          </p>
          {count === 0 ? (
            <p className="text-sm text-muted">{filtering ? "Nothing matches these filters." : `No leave in ${year}.`}</p>
          ) : view === "people" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-sm">
                <thead><tr className="border-b border-subtle text-left text-xs uppercase tracking-wider text-muted">
                  <th className="py-2 pr-3">Employee</th><th className="py-2 pr-3">Manager</th>
                  {MONTHS.map((m) => <th key={m} className="px-1 py-2 text-center">{m}</th>)}
                  <th className="px-2 py-2 text-right">Total</th><th className="px-2 py-2 text-right">Waiting</th>
                </tr></thead>
                <tbody>
                  {lines.slice(0, shown).map((l) => (
                    <Fragment key={l.id}>
                      <tr className="cursor-pointer border-b border-subtle hover:bg-surface-2" onClick={() => setOpen(open === l.id ? null : l.id)}>
                        <td className="py-2 pr-3">
                          <button type="button" aria-expanded={open === l.id} className="flex items-start gap-1.5 text-left">
                            {open === l.id ? <ChevronDown size={15} className="mt-0.5 shrink-0 text-muted" /> : <ChevronRight size={15} className="mt-0.5 shrink-0 text-muted" />}
                            <span><span className="font-semibold text-primary">{l.name}</span>
                              <span className="block text-xs text-muted">{l.code}{!l.active && " · left"}</span></span>
                          </button>
                        </td>
                        <td className="py-2 pr-3 text-xs text-secondary">{l.manager?.name || "—"}</td>
                        {l.months.map((d, i) => (
                          <td key={MONTHS[i]} className="px-1 py-2 text-center">
                            {d ? <span className="inline-block min-w-[1.75rem] rounded-md bg-teal-50 px-1.5 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">{num(d)}</span>
                              : <span className="text-xs text-muted">·</span>}
                          </td>
                        ))}
                        <td className="px-2 py-2 text-right">
                          <b className="text-primary">{num(l.total) || 0}</b>
                          {l.absence > 0 && <span className="block text-[11px] font-semibold text-rose-600 dark:text-rose-400">{num(l.absence)} absence</span>}
                        </td>
                        <td className="px-2 py-2 text-right text-xs font-semibold text-amber-700 dark:text-amber-300">{num(l.waiting)}</td>
                      </tr>
                      {open === l.id && (
                        <tr className="border-b border-subtle bg-surface-2"><td colSpan={16} className="p-3">
                          {l.rows.length === 0 ? <p className="text-sm text-muted">No leave in {year}.</p>
                            : <div className="space-y-2">{l.rows.map((r) => <RequestRow key={r.id} a={r} />)}</div>}
                        </td></tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
                <tfoot><tr className="text-xs font-bold text-secondary">
                  <td className="py-2 pr-3" colSpan={2}>All {lines.length}</td>
                  {total.months.map((d, i) => <td key={MONTHS[i]} className="px-1 py-2 text-center">{num(d) || "·"}</td>)}
                  <td className="px-2 py-2 text-right text-primary">{num(total.days) || 0}</td>
                  <td className="px-2 py-2 text-right">{num(total.waiting)}</td>
                </tr></tfoot>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead><tr className="border-b border-subtle text-left text-xs uppercase tracking-wider text-muted">
                  {["Employee", "Leave", "When", "Days", "Status", "Decided by", "Reason"].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}
                </tr></thead>
                <tbody>
                  {filtered.slice(0, shown).map((r) => (
                    <tr key={r.id} className="border-b border-subtle align-top">
                      <td className="py-2 pr-3"><div className="font-semibold text-primary">{r.employee_name}</div><div className="text-xs text-muted">{r.employee_code}{!r.employee_active && " · left"}</div></td>
                      <td className={`py-2 pr-3 ${absenceText(r.leave_type_name)}`}>{leaveLabel(r.leave_type_name)}</td>
                      <td className="whitespace-nowrap py-2 pr-3">{whenText(r)}</td>
                      <td className="py-2 pr-3 font-semibold">{num(r.days || 0)}</td>
                      <td className="py-2 pr-3"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_LOOK[r.status] || STATUS_LOOK.Cancelled}`}>{r.status}</span></td>
                      <td className="py-2 pr-3 text-xs text-secondary">{decidedBy(r) || "—"}</td>
                      <td className="max-w-[320px] py-2 pr-3 text-xs text-secondary">{r.reason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {count > shown && (
            <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-3 h-9 rounded-xl px-3 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2">
              Show more · {shown} of {count}
            </button>
          )}
          {meta?.truncated && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Only the newest 5,000 leaves of the year are shown.</p>}
          <p className="mt-3 text-xs text-muted">Only approved leave counts in the months. Leave typed straight onto a customer timesheet is not here.</p>
        </>
      )}
    </Panel>
  );
}
