/**
 * One person's leave, like Keka (30 Dec 2026): balances, how each one came about, when they
 * take leave, every leave and every credit. The SAME view in Leave Desk ▸ Balances (a click
 * on a person) and Employees ▸ person ▸ Leave. Server: `/api/leave/hr/employees/{id}?year=`.
 */
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Info } from "lucide-react";
import { crmGet, crmPost } from "../../api";
import { useHasRole } from "../../CrmApp";
import { useCanAct } from "../../useAccess";
import { ErrorBox, inputCls } from "../../components/ui";
import { LoadingBlock, Panel, Ring } from "../employee/parts";
import { RequestRow } from "./MyLeaveDesk";
import { absenceText, fmtDays, isAbsence, leaveLabel, ruleWords } from "./leaveModel";
import { MONTHS, num } from "./leaveHistoryModel";
import { cardFuture, cardLines, day, kindWords, type BalanceCard, type PersonLeave } from "./leaveBalanceModel";

export function usePersonLeave(id: number, year?: number) {
  const [data, setData] = useState<PersonLeave | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setData((await crmGet<PersonLeave>(`/api/leave/hr/employees/${id}${year ? `?year=${year}` : ""}`)).data); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [id, year]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, load };
}

/** The leave-desk right to change a balance (HR, or a role with Leave Applications at Edit). */
export function useLeaveRights() {
  const hr = useHasRole("HR");
  return { view: useCanAct("leave-applications", "view", hr), edit: useCanAct("leave-applications", "edit", hr) };
}

export function BalanceCardView({ c, year, onAdjust }: { c: BalanceCard; year: number; onAdjust?: () => void }) {
  const absence = isAbsence(c.name);
  const total = c.credited + c.carried + c.adjusted;
  const left = c.closed || c.old ? c.balance : c.available ?? 0;
  const future = cardFuture(c, year);
  return (
    <div className={`flex flex-col rounded-2xl border bg-surface-1 p-4 ${absence ? "border-rose-300 dark:border-rose-800" : "border-subtle"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-sm font-bold ${absenceText(c.name) || "text-primary"}`}>{leaveLabel(c.name)}</div>
          <div className="mt-0.5 text-xs text-muted">{c.old ? "Earlier policy" : ruleWords(c)}</div>
        </div>
        {onAdjust && !c.unlimited && !c.old && !c.closed && (
          <button type="button" onClick={onAdjust} className="shrink-0 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Adjust</button>
        )}
      </div>
      {c.unlimited ? (
        <div className="mt-4">
          <div className={`text-4xl font-extrabold leading-none ${absence && c.taken ? "text-rose-600 dark:text-rose-400" : "text-primary"}`}>{num(c.taken) || 0}</div>
          <div className="mt-1 text-sm text-muted">{c.taken === 1 ? "day" : "days"} taken in {year}{c.pending ? ` · ${num(c.pending)} waiting` : ""}</div>
          {absence && c.taken > 0 && <p className="mt-3 flex gap-1.5 text-xs text-rose-700 dark:text-rose-300"><AlertTriangle size={14} className="shrink-0" />Unpaid days, for payroll.</p>}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-4">
          <Ring pct={total > 0 ? (left / total) * 100 : 0} size={92} stroke={9} color="#0d9488" labelClass="text-2xl text-primary" label={num(left) || 0} />
          <dl className="min-w-0 flex-1 space-y-1 text-xs">
            <div className="font-semibold text-primary">{c.closed || c.old ? "days left at the end" : `${left === 1 ? "day" : "days"} left`}</div>
            {cardLines(c).map((l) => <div key={l.label} className="flex justify-between gap-2"><dt className="text-secondary">{l.label}</dt><dd className="font-semibold tabular-nums text-primary">{l.value}</dd></div>)}
          </dl>
        </div>
      )}
      {future && <p className="mt-3 border-t border-subtle pt-2 text-xs text-secondary">{future}</p>}
    </div>
  );
}

function Bars({ title, labels, values, empty }: { title: string; labels: string[]; values: number[]; empty: string }) {
  const max = Math.max(...values, 0);
  return (
    <div className="rounded-2xl border border-subtle bg-surface-1 p-4">
      <div className="text-sm font-bold text-primary">{title}</div>
      {max === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : (
        <ul className="mt-3 flex gap-1">
          {values.map((v, i) => (
            <li key={labels[i]} className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-label={`${labels[i]}: ${fmtDays(v)}`} title={`${labels[i]}: ${fmtDays(v)}`}>
              <span className="h-4 text-[11px] font-bold tabular-nums text-primary">{num(v)}</span>
              <span className="flex h-16 w-full items-end justify-center border-b border-subtle">
                {v > 0 && <span className="block w-full max-w-[18px] rounded-t bg-teal-600 dark:bg-teal-500" style={{ height: `${Math.max(6, (v / max) * 100)}%` }} />}
              </span>
              <span className="text-[11px] text-muted">{labels[i]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function PersonLeaveView({ id, toast, onChanged, showFacts = true }: {
  id: number; toast: (m: string, k?: "ok" | "err") => void; onChanged?: () => void; showFacts?: boolean;
}) {
  const [year, setYear] = useState<number | undefined>(undefined);
  const { data: d, error, load } = usePersonLeave(id, year);
  const { edit } = useLeaveRights();
  const [adj, setAdj] = useState<{ type: number; amount: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<"history" | "passbook">("history");

  const saveAdj = async () => {
    if (!adj || busy) return;
    setBusy(true);
    try {
      const r = await crmPost("/api/leave/hr/balances/adjust", { employee_id: id, leave_type_id: adj.type, amount: Number(adj.amount), note: adj.note });
      setAdj(null); toast(r.message || "Saved"); onChanged?.(); await load();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };

  if (error && !d) return <ErrorBox error={error} onRetry={load} />;
  if (!d) return <LoadingBlock />;
  const current = d.year === Number(d.today.slice(0, 4));
  const ledger = d.ledger.filter((l) => l.amount);
  const facts = [d.policy?.name || "No leave policy", d.reporting_manager ? `Reports to ${d.reporting_manager.name}` : "No reporting manager",
    d.employee.joined ? `Joined ${day(d.employee.joined)}` : "", d.employee.last_working_day ? `Last working day ${day(d.employee.last_working_day)}` : ""].filter(Boolean);
  const week = d.stats.by_weekday.slice(5).some(Boolean) ? 7 : 5;
  return (
    <div className="space-y-4">
      {error && <ErrorBox error={error} onRetry={load} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-secondary">
          {showFacts && <>{facts.join(" · ")}<br /></>}
          <b className="text-primary">{fmtDays(d.stats.taken)}</b> taken in {d.year}
          {d.stats.unpaid > 0 && <> · <span className="font-semibold text-rose-600 dark:text-rose-400">{fmtDays(d.stats.unpaid)} unpaid</span></>}
          {d.stats.waiting > 0 && <> · <span className="font-semibold text-amber-700 dark:text-amber-300">{fmtDays(d.stats.waiting)} waiting for approval</span></>}
        </p>
        <select className={`${inputCls} !w-28`} aria-label="Year" value={d.year} onChange={(e) => { setYear(Number(e.target.value)); setAdj(null); }}>
          {d.years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {d.cards.length === 0 ? (
        <div className="flex gap-2 rounded-2xl border border-subtle bg-surface-2 p-4 text-sm text-secondary"><Info size={16} className="mt-0.5 shrink-0" />
          {current && !d.policy ? "No leave policy covers this person. Add their role in Leave Desk ▸ Leave policies." : `No company leave in ${d.year}.`}</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {d.cards.map((c) => <BalanceCardView key={c.leave_type_id} c={c} year={d.year}
            onAdjust={edit && current ? () => setAdj({ type: c.leave_type_id, amount: "", note: "" }) : undefined} />)}
        </div>
      )}
      {adj && (
        <div className="grid gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:bg-amber-950/30 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
          <label className="text-xs font-semibold text-secondary">Days (+ add, − take off)
            <input type="number" step={0.5} className={`${inputCls} mt-1`} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-secondary">Why change {leaveLabel(d.cards.find((c) => c.leave_type_id === adj.type)?.name)}? (shown in the history)
            <input className={`${inputCls} mt-1`} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="e.g. Comp-off for weekend release" />
          </label>
          <div className="flex items-end gap-2">
            <button type="button" className="h-10 rounded-xl px-3 text-sm ring-1 ring-subtle" onClick={() => setAdj(null)}>Cancel</button>
            <button type="button" disabled={busy || !Number(adj.amount) || adj.note.trim().length < 5} onClick={() => void saveAdj()}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-amber-600 px-3 text-sm font-bold text-white disabled:opacity-50"><Check size={14} /> Save</button>
          </div>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Bars title="Leave by month" labels={MONTHS} values={d.stats.by_month} empty={`No approved leave in ${d.year}.`} />
        <Bars title="Days of the week taken off" labels={WEEK.slice(0, week)} values={d.stats.by_weekday.slice(0, week)} empty="Nothing to show yet." />
      </div>

      <Panel>
        <div className="mb-3 inline-flex rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Leave details">
          {([["history", `Leave history (${d.applications.length})`], ["passbook", "Balance changes"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={section === k} onClick={() => setSection(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${section === k ? "bg-surface-1 text-primary shadow-raised" : "text-secondary"}`}>{l}</button>
          ))}
        </div>
        {section === "history" ? (
          d.applications.length === 0 ? <p className="text-sm text-muted">No leave requests in {d.year}.</p>
            : <div className="space-y-2">{d.applications.map((a) => <RequestRow key={a.id} a={a} />)}</div>
        ) : ledger.length === 0 ? <p className="text-sm text-muted">No balance changes in {d.year}.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-subtle text-left text-xs uppercase tracking-wider text-muted">
                <th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Leave</th><th className="py-2 pr-3">What happened</th>
                <th className="py-2 pr-3 text-right">Days</th><th className="py-2 text-right">Balance after</th>
              </tr></thead>
              <tbody>{ledger.map((l) => (
                <tr key={l.id} className="border-b border-subtle align-top">
                  <td className="whitespace-nowrap py-2 pr-3 text-xs text-secondary">{l.at ? new Date(l.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""}</td>
                  <td className={`py-2 pr-3 ${absenceText(l.leave_type_name)}`}>{leaveLabel(l.leave_type_name)}</td>
                  <td className="py-2 pr-3"><span className="font-semibold text-primary">{kindWords(l.kind)}</span><span className="block text-xs text-secondary">{l.note}</span></td>
                  <td className={`py-2 pr-3 text-right font-bold tabular-nums ${(l.amount || 0) < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{(l.amount || 0) > 0 ? "+" : "−"}{num(Math.abs(l.amount || 0))}</td>
                  <td className="py-2 text-right tabular-nums">{isAbsence(l.leave_type_name) ? "—" : num(l.balance_after || 0) || 0}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
      {(d.project_leave || []).map((p) => (
        <p key={p.project_employee_id} className="text-sm text-secondary"><b className="text-primary">Leave on {p.project_name}</b> (that customer's policy): {p.types.map((t) => `${t.name} ${num(t.balance) || 0}`).join(" · ")}</p>
      ))}
    </div>
  );
}
