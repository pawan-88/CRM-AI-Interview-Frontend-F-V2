/** Deployed heads vs invoices (28 Dec 2026) — types + PURE helpers; the server
 *  (`services/deployed_invoices.py`) holds every rule. */
export type HeadGroup = "invoiced" | "pending" | "not_needed";
export type GroupFilter = "all" | HeadGroup;

export type HeadRow = {
  pe_id: number; employee_id: number; employee: string; employee_code: string | null;
  customer_id: number; customer: string | null; project_id: number; project: string | null;
  month: string; month_label: string; from: string; to: string; full_month: boolean;
  timesheet_id: number | null; timesheet_status: string | null; timesheet_month: string | null; period_label: string | null;
  invoices: { id: number; number: string | null; date: string | null; part: number | null }[];
  proforma: { id: number; number: string | null } | null;
  amount: number; waiting_amount: number;
  state: string; group: HeadGroup; state_label: string; owner: string;
};
export type HeadCounts = {
  rows: number; heads: number; people: number; invoiced: number; pending: number; not_needed: number;
  expected: number; invoices: number; amount: number;
  states: { key: string; label: string; owner: string; group: HeadGroup; count: number }[];
};
export type OtherInvoice = {
  id: number; number: string | null; date: string | null; employee: string | null; customer: string | null;
  project: string | null; amount: number; reason: string;
};
export type DeployedData = {
  label: string; period_key: string; rows: HeadRow[]; counts: HeadCounts; invoices_total: number;
  other_invoices: OtherInvoice[]; single_month: boolean; running: boolean; not_counted_before: string | null;
};
export type HeadFilters = { group: GroupFilter; state: string; search: string };

/** PURE. The rows the chips, the "why" list and the search box leave. */
export function filterHeads(rows: HeadRow[], f: HeadFilters): HeadRow[] {
  const words = f.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.group !== "all" && r.group !== f.group) return false;
    if (f.state && r.state !== f.state) return false;
    if (!words.length) return true;
    const hay = [r.employee, r.employee_code, r.customer, r.project, r.month_label, r.state_label, r.proforma?.number,
      ...r.invoices.map((i) => i.number)].filter(Boolean).join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** PURE. Rows under their customer, in the server's order. */
export function groupHeads(rows: HeadRow[]): { customer_id: number; customer: string; rows: HeadRow[] }[] {
  const out = new Map<number, { customer_id: number; customer: string; rows: HeadRow[] }>();
  for (const r of rows) {
    if (!out.has(r.customer_id)) out.set(r.customer_id, { customer_id: r.customer_id, customer: r.customer || "—", rows: [] });
    out.get(r.customer_id)!.rows.push(r);
  }
  return [...out.values()];
}

const n = (v: number, one: string, many = `${one}s`) => `${v} ${v === 1 ? one : many}`;

/** PURE. The invoices tile's small line. A quarter / FY counts person-months. */
export function coverageLine(d: DeployedData): string {
  const c = d.counts;
  const none = c.not_needed ? ` · ${c.not_needed} need no invoice` : "";
  if (!c.expected) return c.rows ? "no invoice needed in this period" : "nobody deployed in this period";
  const unit = d.single_month ? "" : " person-months";
  if (!c.pending) return `every deployed ${d.single_month ? "person" : "person-month"} is invoiced${none}`;
  return `${c.pending}${unit} not invoiced${d.running ? " yet, month still running" : ", click to see who"}${none}`;
}

/** PURE. How the page's invoice count is made up, so both numbers can be checked. */
export function reconcileLine(d: DeployedData): string {
  const others = d.other_invoices.length;
  const on = d.invoices_total - others;
  return `${n(d.invoices_total, "tax invoice")} in ${d.label} = ${on} for deployed people`
    + (others ? ` + ${others} other (see below)` : "");
}

/** PURE. The page that settles a row. */
export function headLink(r: HeadRow): { to: string; label: string } | null {
  if (r.state === "sow") return { to: `projects/${r.project_id}?tab=milestones`, label: "Milestones" };
  if ((r.state === "proforma" || r.state === "returned") && r.proforma) return { to: `invoices/${r.proforma.id}`, label: "Open Proforma" };
  if (r.timesheet_id) return { to: `timesheets/${r.timesheet_id}`, label: "Open timesheet" };
  if (r.state === "not_created") return { to: "timesheets?tab=due", label: "Create timesheet" };
  return null;
}
