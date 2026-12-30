import { describe, expect, it } from "vitest";
import { EMPTY_HISTORY, decidedBy, filterHistory, historyTotals, leavesCsv, managersOf, peopleCsv, personLines, type HistoryRow } from "./leaveHistoryModel";

const row = (o: Partial<HistoryRow>): HistoryRow => ({
  id: 1, employee_id: 1, employee_name: "Asha Rao", employee_code: "CON1", leave_type_id: 1, leave_type_name: "Leave",
  leave_period_type: "Full_Day", from_date: "2026-12-03", to_date: "2026-12-03", days: 1, status: "Approved", approval_mode: "any",
  stage: { key: "approved", label: "Approved", waiting_for: null }, by_month: { "2026-12": 1 }, days_in_year: 1,
  manager: { id: 9, name: "Amit" }, employee_active: true, ...o,
});
const rows = [
  row({}),
  row({ id: 2, leave_type_name: "Unapproved Absence", by_month: { "2026-11": 0.5 }, days_in_year: 0.5, days: 0.5 }),
  row({ id: 3, status: "Pending" }),
  row({ id: 4, employee_id: 2, employee_name: "Ravi K", employee_code: "CON2", status: "Rejected", manager: null, reason: "=1+1" }),
];

describe("leave history", () => {
  it("counts approved leave only, waiting apart", () => {
    const lines = personLines(rows, [], EMPTY_HISTORY);
    expect(lines.map((l) => [l.name, l.total, l.absence, l.waiting])).toEqual([["Asha Rao", 1.5, 0.5, 1], ["Ravi K", 0, 0, 0]]);
    expect(lines[0].months[10]).toBe(0.5);
    expect(historyTotals(lines)).toMatchObject({ days: 1.5, absence: 0.5, waiting: 1, people: 1 });
  });
  it("lists a team member with no leave, until a filter asks for particular leaves", () => {
    const team = [{ id: 7, name: "Zoya", code: "CON7", manager: { id: 9, name: "Amit" } }];
    expect(personLines(rows, team, EMPTY_HISTORY).map((l) => l.name)).toContain("Zoya");
    expect(personLines(rows, team, { ...EMPTY_HISTORY, status: "Approved" }).map((l) => l.name)).not.toContain("Zoya");
    expect(managersOf(rows, team)).toEqual([{ id: 9, name: "Amit" }]);
  });
  it("filters by name, Emp ID, type, status, month and manager", () => {
    const ids = (f: object) => filterHistory(rows, { ...EMPTY_HISTORY, ...f }).map((r) => r.id);
    expect(ids({ search: "con2" })).toEqual([4]);
    expect(ids({ type: "Unapproved Absence" })).toEqual([2]);
    expect(ids({ month: "2026-11" })).toEqual([2]);
    expect(ids({ manager: "9", status: "Approved" })).toEqual([1, 2]);
  });
  it("downloads safely and names who decided", () => {
    expect(leavesCsv(rows)).toContain("'=1+1");
    expect(peopleCsv(personLines(rows, [], EMPTY_HISTORY)).split("\r\n")).toHaveLength(3);
    expect(decidedBy(row({ rm_decision: "Approved", rm: { id: 9, name: "Amit" }, hr_decision: "Approved", hr_decided_by_name: "Hema" }))).toBe("Amit, Hema");
  });
});
