/**
 * Leave Desk ▸ Balances, like Keka (30 Dec 2026): everyone a leave policy covers, one line a
 * person — what is left, taken, when they were last away. A click opens `PersonLeaveView`.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, Info, Search, UserRound } from "lucide-react";
import { crmGet } from "../../api";
import { useSessionState } from "../../lib/pageState";
import { CrmLink } from "../../routerHooks";
import { ErrorBox, Modal, inputCls } from "../../components/ui";
import { DialogHero } from "../../components/dialogKit";
import { LoadingBlock, Panel } from "../employee/parts";
import { saveCsv } from "./LeaveHistory";
import { PersonLeaveView } from "./PersonLeave";
import { absenceText, fmtDays, isAbsence, whenText } from "./leaveModel";
import { num } from "./leaveHistoryModel";
import {
  EMPTY_BALANCE, SHOW, balanceTotals, balanceTypes, balancesCsv, cardOf, filterBalances, optionsOf,
  type BalanceCard, type BalanceMeta, type BalanceRow, type LeaveBrief,
} from "./leaveBalanceModel";

const PAGE = 50;

function Cell({ c }: { c?: BalanceCard }) {
  if (!c) return <span className="text-muted">—</span>;
  if (c.unlimited) {
    return c.taken || c.pending ? <span className={`text-xs font-semibold ${isAbsence(c.name) ? "text-rose-600 dark:text-rose-400" : "text-primary"}`}>
      {num(c.taken) || 0} taken{c.pending ? ` · ${num(c.pending)} waiting` : ""}</span> : <span className="text-xs text-muted">none</span>;
  }
  const total = c.credited + c.carried + c.adjusted;
  const left = c.closed || c.old ? c.balance : c.available ?? 0;
  return (
    <div className="w-40">
      <div className="flex items-baseline justify-between gap-2"><span><b className="text-base text-primary">{num(left) || 0}</b> <span className="text-xs text-muted">left of {num(total) || 0}</span></span>
        <span className="text-xs text-secondary">{num(c.taken) || 0} taken</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-teal-600 dark:bg-teal-500" style={{ width: `${total > 0 ? Math.min(100, (left / total) * 100) : 0}%` }} /></div>
      {(c.pending > 0 || c.old) && <div className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">{c.pending > 0 ? `${num(c.pending)} waiting` : "earlier policy"}</div>}
    </div>
  );
}
const brief = (b: LeaveBrief) => (b ? whenText({ ...b, half_day_part: b.half_day_part ?? null }) : "");

export function LeaveBalancesView({ toast, onPolicies }: { toast: (m: string, k?: "ok" | "err") => void; onPolicies: () => void }) {
  const [year, setYear] = useSessionState<number>("leave.balances.year", new Date().getFullYear());
  const [f, setF] = useSessionState("leave.balances", EMPTY_BALANCE);
  const [rows, setRows] = useState<BalanceRow[] | null>(null);
  const [meta, setMeta] = useState<BalanceMeta | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<BalanceRow | null>(null);
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<typeof f>) => { setF((o) => ({ ...o, ...patch })); setShown(PAGE); };

  const load = useCallback(async () => {
    try {
      const r = await crmGet<BalanceRow[]>(`/api/leave/hr/balances?year=${year}`);
      setRows(r.data || []); setMeta(r.meta as unknown as BalanceMeta); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [year]);
  useEffect(() => { setRows(null); void load(); }, [load]);

  const list = useMemo(() => filterBalances(rows || [], f), [rows, f]);
  const total = useMemo(() => balanceTotals(list), [list]);
  const types = useMemo(() => balanceTypes(rows || []), [rows]);
  const opts = useMemo(() => optionsOf(rows || []), [rows]);
  const filtering = Object.values(f).some(Boolean);
  const current = !meta || meta.year === Number(meta.today.slice(0, 4));
  const pick = (key: "policy" | "department" | "manager", every: string, items: { id: string | number; name: string }[], w: string) => (items.length > 1 || f[key]) && (
    <select className={`${inputCls} ${w}`} aria-label={every} value={f[key]} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{every}</option>{items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  if (error) return <ErrorBox error={error} onRetry={load} />;
  return (
    <Panel title="Leave balances" subtitle="Everyone a leave policy covers. Click a person for the full history."
      action={(
        <button type="button" disabled={!list.length} onClick={() => saveCsv(balancesCsv(list, types), `leave-balances-${year}.csv`)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2 disabled:opacity-50"><Download size={14} /> Download</button>
      )}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className={`${inputCls} !w-28`} aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {[...new Set([...(meta?.years || []), year])].sort((a, b) => b - a).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} !w-56 pl-8`} placeholder="Name or Emp ID" value={f.search} onChange={(e) => set({ search: e.target.value })} />
        </div>
        <select className={`${inputCls} !w-48`} aria-label="Show" value={f.show} onChange={(e) => set({ show: e.target.value })}>
          {SHOW.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {pick("policy", "Every policy", opts.policies, "!w-44")}
        {pick("department", "Every department", opts.departments.map((d) => ({ id: d, name: d })), "!w-44")}
        {pick("manager", "Every manager", opts.managers, "!w-44")}
        {filtering && <button type="button" onClick={() => set(EMPTY_BALANCE)} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Clear</button>}
      </div>
      {!rows ? <LoadingBlock /> : (
        <>
          <p className="mb-3 text-sm text-secondary">
            <b className="text-primary">{list.length}</b> {list.length === 1 ? "person" : "people"} · {fmtDays(total.taken)} taken
            {current && <> · <b className="text-primary">{fmtDays(total.left)}</b> left</>}
            {total.lapse > 0 && <> · {fmtDays(total.lapse)} {current ? "lapse on 31 Dec if not used" : "lapsed"}</>}
            {total.absence > 0 && <> · <span className="font-semibold text-rose-600 dark:text-rose-400">{fmtDays(total.absence)} unapproved absence</span></>}
            {total.waiting > 0 && <> · <span className="font-semibold text-amber-700 dark:text-amber-300">{fmtDays(total.waiting)} waiting for approval</span></>}
            {total.away > 0 && <> · {total.away} away today</>}
          </p>
          {current && !!meta?.uncovered && !filtering && (
            <p className="mb-3 flex items-center gap-1.5 text-xs text-secondary"><Info size={14} />{meta.uncovered} active {meta.uncovered === 1 ? "person has" : "people have"} no leave policy, so no balance here.
              <button type="button" onClick={onPolicies} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">Leave policies</button></p>
          )}
          {list.length === 0 ? <p className="text-sm text-muted">{filtering ? "No one matches these filters." : `No leave balances in ${year}.`}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead><tr className="border-b border-subtle text-left text-xs uppercase tracking-wider text-muted">
                  <th className="py-2 pr-4">Employee</th>{types.map((t) => <th key={t} className={`py-2 pr-4 ${absenceText(t)}`}>{t}</th>)}
                  <th className="py-2 pr-4">Last leave</th>{current && <th className="py-2 pr-4">Next leave</th>}<th className="py-2 pr-4">Manager</th>
                </tr></thead>
                <tbody>{list.slice(0, shown).map((r) => (
                  <tr key={r.id} className="cursor-pointer border-b border-subtle hover:bg-surface-2" onClick={() => setOpen(r)}>
                    <td className="py-2.5 pr-4"><button type="button" className="text-left"><span className="font-semibold text-primary">{r.name}</span>
                      {r.away_today && <span className="ml-1.5 rounded-full bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">Away today</span>}
                      <span className="block text-xs text-muted">{[r.code, r.designation, r.is_active ? "" : "left"].filter(Boolean).join(" · ")}</span></button></td>
                    {types.map((t) => <td key={t} className="py-2.5 pr-4"><Cell c={cardOf(r, t)} /></td>)}
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-secondary">{brief(r.last_leave) || "—"}</td>
                    {current && <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-secondary">{brief(r.next_leave) || "—"}</td>}
                    <td className="py-2.5 pr-4 text-xs text-secondary">{r.reporting_manager?.name || "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {list.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-3 h-9 rounded-xl px-3 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2">Show more · {shown} of {list.length}</button>}
        </>
      )}
      {open && (
        <Modal title={open.name} onClose={() => setOpen(null)} xl
          hero={<DialogHero tone="emerald" icon={UserRound} eyebrow={open.policy?.name || "Leave"} title={open.name}
            subtitle={[open.code, open.designation, open.department].filter(Boolean).join(" · ")} />}>
          <div className="mb-3 text-right"><CrmLink to={`employees/${open.id}?tab=leave`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Open employee profile <ExternalLink size={12} /></CrmLink></div>
          <PersonLeaveView id={open.id} toast={toast} onChanged={() => void load()} />
        </Modal>
      )}
    </Panel>
  );
}
