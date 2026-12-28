import { describe, expect, it } from "vitest";
import {
  coverageLine, filterHeads, groupHeads, headLink, reconcileLine, type DeployedData, type HeadRow,
} from "./deployedInvoicesModel";

const row = (o: Partial<HeadRow>): HeadRow => ({
  pe_id: 1, employee_id: 1, employee: "Dev Rao", employee_code: "K1", customer_id: 1, customer: "HARMAN", project_id: 7,
  project: "IVI", month: "2026-08", month_label: "Aug 2026", from: "2026-08-01", to: "2026-08-31", full_month: true,
  timesheet_id: 3, timesheet_status: "Approved", timesheet_month: "Aug 2026", period_label: null,
  invoices: [{ id: 9, number: "INV-1", date: "2026-09-05", part: null }], proforma: null, amount: 100, waiting_amount: 0,
  state: "invoiced", group: "invoiced", state_label: "Invoice generated", owner: "", ...o,
});
const rows = [
  row({}),
  row({ employee_id: 2, employee: "Asha K", invoices: [], state: "to_raise", group: "pending", state_label: "Proforma to raise", customer_id: 2, customer: "VISTEON" }),
  row({ employee_id: 3, employee: "Ravi P", invoices: [], timesheet_id: null, state: "not_created", group: "pending", state_label: "Timesheet not created" }),
];
const data = (o: Partial<DeployedData>, c: Partial<DeployedData["counts"]> = {}): DeployedData => ({
  label: "August 2026", period_key: "2026-08", rows, invoices_total: 43, other_invoices: [], single_month: true, running: false,
  not_counted_before: null, ...o,
  counts: { rows: 3, heads: 3, people: 3, invoiced: 1, pending: 2, not_needed: 0, expected: 3, invoices: 1, amount: 100, states: [], ...c },
});

describe("deployed heads vs invoices", () => {
  it("filters by group, step and search together", () => {
    const f = { group: "all" as const, state: "", search: "" };
    expect(filterHeads(rows, f)).toHaveLength(3);
    expect(filterHeads(rows, { ...f, group: "pending" }).map((r) => r.employee)).toEqual(["Asha K", "Ravi P"]);
    expect(filterHeads(rows, { ...f, group: "pending", state: "not_created" }).map((r) => r.employee)).toEqual(["Ravi P"]);
    expect(filterHeads(rows, { ...f, search: "inv-1 harman" })).toHaveLength(1);
    expect(groupHeads(rows).map((g) => [g.customer, g.rows.length])).toEqual([["HARMAN", 2], ["VISTEON", 1]]);
  });

  it("says how the counts add up", () => {
    expect(coverageLine(data({}))).toBe("2 not invoiced, click to see who");
    expect(coverageLine(data({ running: true }))).toContain("still running");
    expect(coverageLine(data({}, { pending: 0 }))).toBe("every deployed person is invoiced");
    expect(coverageLine(data({ single_month: false }, { not_needed: 4 }))).toBe("2 person-months not invoiced, click to see who · 4 need no invoice");
    expect(reconcileLine(data({}))).toBe("43 tax invoices in August 2026 = 43 for deployed people");
    const other = { id: 1, number: "M-1", date: null, employee: null, customer: null, project: null, amount: 1, reason: "" };
    expect(reconcileLine(data({ other_invoices: [other] }))).toBe("43 tax invoices in August 2026 = 42 for deployed people + 1 other (see below)");
  });

  it("links to the page that settles the row", () => {
    expect(headLink(rows[1])).toEqual({ to: "timesheets/3", label: "Open timesheet" });
    expect(headLink(rows[2])!.to).toBe("timesheets?tab=due");
    expect(headLink(row({ state: "proforma", proforma: { id: 44, number: "PI-1" } }))!.to).toBe("invoices/44");
    expect(headLink(row({ state: "sow", timesheet_id: null }))!.to).toBe("projects/7?tab=milestones");
  });
});
