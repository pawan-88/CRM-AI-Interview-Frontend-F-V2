/** Deployed heads vs invoices (28 Dec 2026) — the Revenue page's second view beside
 *  the Invoice tracker: everybody who was on a project in the period and their tax
 *  invoice, or the step it is stuck on. Follows the page's period and scope. */
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";

import { authFetch } from "../../../api/client";
import { qs } from "../../api";
import { CrmLink } from "../../routerHooks";
import { CONTROL, Panel } from "../../components/controlTower";
import { ddmmyyyy, money2 } from "./InvoiceTrackerPanel";
import {
  filterHeads, groupHeads, headLink, reconcileLine, type DeployedData, type GroupFilter, type HeadFilters, type HeadRow,
} from "./deployedInvoicesModel";

const TH = "sticky top-0 z-10 whitespace-nowrap border-b border-subtle bg-[#1e3a8a] px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-[#fff]";
const TD = "border-b border-subtle px-3 py-2 align-top text-sm text-secondary";
const LINK = "font-semibold text-brand-700 hover:underline dark:text-brand-300";
const CHIP: Record<HeadRow["group"], string> = {
  invoiced: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  pending: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200",
  not_needed: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
};

type Query = { month: string; period: string; customer_id?: number; project_id?: number; branch_id?: number };

export function DeployedInvoicesPanel({ data, error, loading, query, filters, onFilters, onError }: {
  data: DeployedData | null; error: string; loading: boolean; query: Query;
  filters: HeadFilters; onFilters: (f: HeadFilters) => void; onError: (msg: string) => void;
}) {
  const [exporting, setExporting] = useState(false);
  const rows = useMemo(() => filterHeads(data?.rows ?? [], filters), [data, filters]);
  const groups = useMemo(() => groupHeads(rows), [rows]);
  const c = data?.counts;
  const narrowed = filters.group !== "all" || !!filters.state || !!filters.search.trim();
  const reasons = (c?.states ?? []).filter((s) => filters.group === "all" || s.group === filters.group);

  const download = async () => {
    setExporting(true);
    try {
      const group = filters.group === "all" ? undefined : filters.group;
      const res = await authFetch(`/api/reports/revenue/deployed-invoices${qs({ ...query, group, format: "xlsx" })}`);
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `karnex-deployed-vs-invoices-${data?.period_key || query.month}.xlsx`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      onError(e?.message || "Download failed");
    } finally {
      setExporting(false);
    }
  };

  const chip = (key: GroupFilter, label: string, count: number, tone: string) => (
    <button type="button" onClick={() => onFilters({ ...filters, group: key, state: "" })} aria-pressed={filters.group === key}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
        filters.group === key ? `${tone} border-transparent` : "border-subtle bg-surface-1 text-secondary hover:bg-surface-2"}`}>
      {label} <span className="tabular-nums opacity-80">{count}</span>
    </button>
  );

  return (
    <Panel
      title="Deployed heads and their invoices"
      hint={data ? reconcileLine(data) : "Who was on a project, and their tax invoice"}
      action={
        <button type="button" onClick={() => void download()} disabled={exporting || !data}
          className="inline-flex h-9 items-center gap-1.5 rounded-control bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          <Download size={15} aria-hidden /> {exporting ? "Downloading…" : "Download Excel"}
        </button>
      }
    >
      {error ? (
        <p className="rounded-card border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300">{error}</p>
      ) : !data || !c ? (
        <p className="text-sm text-muted">Loading the deployed people…</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="relative min-w-[14rem] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input value={filters.search} onChange={(e) => onFilters({ ...filters, search: e.target.value })}
                placeholder="Employee, customer, project, invoice no…" aria-label="Search deployed people" className={`${CONTROL} w-full pl-8`} />
            </label>
            {chip("all", data.single_month ? "All deployed" : "All person-months", c.rows, "bg-brand-600 text-white")}
            {chip("invoiced", "Invoiced", c.invoiced, "bg-emerald-600 text-white")}
            {chip("pending", "Not invoiced", c.pending, "bg-rose-600 text-white")}
            {c.not_needed > 0 && chip("not_needed", "No invoice needed", c.not_needed, "bg-slate-600 text-white")}
            {reasons.length > 1 && (
              <select value={filters.state} onChange={(e) => onFilters({ ...filters, state: e.target.value })}
                aria-label="Where it stands" className={`${CONTROL} max-w-xs`}>
                <option value="">Every step</option>
                {reasons.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.count})</option>)}
              </select>
            )}
          </div>
          {data.not_counted_before && (
            <p className="mb-3 text-xs text-muted">Orbit holds timesheets from {data.not_counted_before}; earlier months are not counted here.</p>
          )}
          {!rows.length ? (
            <p className="rounded-card border border-dashed border-subtle px-3 py-6 text-center text-sm text-muted">
              {c.rows ? "Nobody matches these filters." : `Nobody was on a project in ${data.label}.`}
            </p>
          ) : (
            <div className={`-mx-5 max-h-[34rem] overflow-auto border-y border-subtle transition-opacity ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[960px] border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={TH}>Employee</th>
                    <th className={TH}>Project</th>
                    <th className={TH}>Work month</th>
                    <th className={TH}>Timesheet</th>
                    <th className={TH}>Tax invoice</th>
                    <th className={`${TH} !text-right`}>Amount before GST</th>
                    <th className={TH}>Where it stands</th>
                  </tr>
                </thead>
                {groups.map((g) => (
                  <tbody key={g.customer_id}>
                    <tr>
                      <td colSpan={7} className="border-b border-subtle bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-800 dark:bg-brand-900 dark:text-brand-200">
                        {g.customer}
                        <span className="text-xs font-semibold text-secondary">
                          {narrowed ? <> · {g.rows.length} shown</> : <>
                            {" "}· {g.rows.length} deployed · {g.rows.filter((r) => r.group === "invoiced").length} invoiced
                            {g.rows.some((r) => r.group === "pending") ? ` · ${g.rows.filter((r) => r.group === "pending").length} not invoiced` : ""}
                          </>}
                        </span>
                      </td>
                    </tr>
                    {g.rows.map((r) => {
                      const link = headLink(r);
                      return (
                        <tr key={`${r.employee_id}-${r.project_id}-${r.month}`} className="hover:bg-surface-2">
                          <td className={`${TD} whitespace-nowrap font-semibold text-primary`}>
                            <CrmLink to={`project-employees/${r.pe_id}`} className="hover:underline">{r.employee}</CrmLink>
                            {r.employee_code && <div className="text-[11px] font-normal text-muted">{r.employee_code}</div>}
                          </td>
                          <td className={TD}><CrmLink to={`projects/${r.project_id}`} className="hover:underline">{r.project || "—"}</CrmLink></td>
                          <td className={`${TD} whitespace-nowrap`}>
                            {r.month_label}
                            {!r.full_month && <div className="text-[11px] text-muted">{ddmmyyyy(r.from).slice(0, 5)} to {ddmmyyyy(r.to).slice(0, 5)}</div>}
                          </td>
                          <td className={`${TD} whitespace-nowrap`}>
                            {r.timesheet_id
                              ? <CrmLink to={`timesheets/${r.timesheet_id}`} className="hover:underline">{r.timesheet_status}</CrmLink>
                              : <span className="text-muted">None</span>}
                            {(r.period_label || (r.state === "other_sheet" && r.timesheet_month)) && (
                              <div className="text-[11px] text-muted">{r.state === "other_sheet" ? `${r.timesheet_month} sheet` : r.period_label}</div>
                            )}
                          </td>
                          <td className={`${TD} whitespace-nowrap`}>
                            {r.invoices.length ? r.invoices.map((i) => (
                              <div key={i.id}>
                                <CrmLink to={`invoices/${i.id}`} className={LINK}>{i.number || `#${i.id}`}</CrmLink>
                                <span className="ml-1.5 text-[11px] text-muted">{ddmmyyyy(i.date)}{i.part ? ` · part ${i.part}` : ""}</span>
                              </div>
                            )) : <span className="text-muted">—</span>}
                          </td>
                          <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>
                            {r.invoices.length ? <span className="font-semibold text-primary">{money2(r.amount)}</span> : null}
                            {r.waiting_amount > 0 && <div className="text-[11px] text-rose-700 dark:text-rose-300">{money2(r.waiting_amount)} waiting</div>}
                          </td>
                          <td className={TD}>
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${CHIP[r.group]}`}>{r.state_label}</span>
                            {r.group !== "invoiced" && (r.owner || link) && (
                              <div className="mt-0.5 text-[11px] text-muted">
                                {r.owner && <>With {r.owner}</>}{r.owner && link && " · "}
                                {link && <CrmLink to={link.to} className={LINK}>{link.label}</CrmLink>}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
              </table>
            </div>
          )}
          {data.other_invoices.length > 0 && (
            <section className="mt-4">
              <h4 className="text-sm font-bold text-primary">Other invoices in {data.label} ({data.other_invoices.length})</h4>
              <p className="text-xs text-muted">Counted in the revenue, but not matched to a deployed person.</p>
              <ul className="mt-2 divide-y divide-subtle rounded-card border border-subtle">
                {data.other_invoices.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-sm text-secondary">
                    <CrmLink to={`invoices/${o.id}`} className={LINK}>{o.number || `#${o.id}`}</CrmLink>
                    <span>{[o.employee, o.customer, o.project].filter(Boolean).join(" · ")}</span>
                    <span className="text-xs text-muted">{o.reason}</span>
                    <span className="ml-auto font-semibold tabular-nums text-primary">{money2(o.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Panel>
  );
}
