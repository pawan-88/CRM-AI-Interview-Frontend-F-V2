import { describe, expect, it } from "vitest";
import { EMPTY_BALANCE, balanceTotals, balanceTypes, balancesCsv, cardFuture, cardLines, filterBalances, leftOf, type BalanceCard, type BalanceRow } from "./leaveBalanceModel";

const card = (p: Partial<BalanceCard>): BalanceCard => ({
  leave_type_id: 1, name: "Leave", unlimited: false, is_paid: true, allow_half_day: true, credit_frequency: "monthly", credit_amount: 1,
  max_per_month: 1, year_end: "lapse", carry_max: null, accrued: 3, carried: 0, taken: 1, pending: 0, balance: 2, available: 2, this_month: 0,
  month_left: 1, note: null, old: false, credited: 3, adjusted: 0, other_used: 0, closed: false, lapsed: 0, carried_out: 0, will_lapse: 2,
  next_credit: { date: "2027-01-01", days: 1 }, ...p,
} as BalanceCard);
const absence = (taken: number) => card({ leave_type_id: 2, name: "Unapproved Absence", unlimited: true, taken, balance: 0, available: null, credited: 0, will_lapse: 0, next_credit: null });
const row = (id: number, name: string, p: Partial<BalanceRow> = {}): BalanceRow => ({
  id, name, code: `K${id}`, is_active: true, designation: "Trainee", department: "Embedded", policy: { id: 1, name: "Trainees", description: null, approval_mode: "any", approval_words: "" } as BalanceRow["policy"],
  reporting_manager: { id: 9, name: "Ravi" }, cards: [absence(0), card({})], last_leave: null, next_leave: null, away_today: false, ...p,
});

describe("leave balances", () => {
  it("explains a balance and what happens next", () => {
    const c = card({ adjusted: 2, balance: 4, available: 3.5, pending: 0.5, will_lapse: 3.5 });
    expect(cardLines(c).map((l) => `${l.label} ${l.value}`)).toEqual(["Credited +3", "Changed by HR +2", "Taken −1", "Waiting for approval −0.5"]);
    expect(cardFuture(c, 2026)).toMatch(/Next credit: 1 on 1 Jan 2027 · 3.5 lapses on 31 Dec/);
    expect(cardFuture(card({ closed: true, lapsed: 1, carried_out: 1 }), 2026)).toBe("1 lapsed · 1 moved to 2027");
    expect(cardFuture(absence(3), 2026)).toBeNull();
  });
  it("filters and adds up", () => {
    const rows = [row(1, "Asha Patil"), row(2, "Bala", { cards: [card({ available: 0, balance: 0, will_lapse: 0 }), absence(3)], reporting_manager: null, away_today: true })];
    const f = (p: object) => filterBalances(rows, { ...EMPTY_BALANCE, ...p }).map((r) => r.id);
    expect([f({ search: "patil asha" }), f({ search: "k2" }), f({ show: "none" }), f({ show: "absence" }), f({ show: "away" }), f({ manager: "9" }), f({ policy: "1" })])
      .toEqual([[1], [2], [2], [2], [2], [1], [1, 2]]);
    expect(balanceTotals(rows)).toEqual({ left: 2, absence: 3, waiting: 0, away: 1, taken: 2, lapse: 2 });
    expect(balanceTypes(rows)).toEqual(["Leave", "Unapproved Absence"]);
    expect(leftOf({ cards: [card({ closed: true })] })).toBe(0);
  });
  it("downloads one line a person, formula-safe", () => {
    const csv = balancesCsv([row(1, "=cmd")], ["Leave", "Unapproved Absence"]).split("\r\n");
    expect(csv).toHaveLength(2);
    expect(csv[1].startsWith("=")).toBe(false);
    expect(csv[1]).toContain("No limit");
  });
});
