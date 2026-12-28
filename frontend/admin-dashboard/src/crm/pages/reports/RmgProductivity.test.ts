import { describe, expect, it } from "vitest";
import { changeText, entryNumbers, funnelOf, madeOf, moveTone, namesChanged, namesPayload, notesFor, peopleShown, shiftMonth, show, whyBlank } from "./rmgProductivityModel";
import type { Metric, Report } from "./rmgProductivityModel";

const m = (key: string, value: number | null, extra: Partial<Metric> = {}): Metric => ({
  key, section: "funnel", label: key, hint: "", rule: "sum", good: "up", unit: null, manual: false, can_add: false, team_only: false,
  value, previous: null, change: null, to_date: value, in_orbit: value, added: [], rows: value || 0, sub: null, from: null, available: true, since: null, ...extra,
});

describe("RMG Productivity", () => {
  it("steps months across a year", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
  });

  it("never prints a missing figure as 0", () => {
    expect(show(null)).toBe("—");
    expect(show(0)).toBe("0");
    expect(show(24.2, "%")).toBe("24.2%");
    expect(changeText(null)).toBe("—");
    expect(changeText(-3)).toBe("−3");
    expect(changeText(4.5, "%")).toBe("+4.5 pts");
    expect(whyBlank(m("closed", null, { available: false }))).toBe("Orbit has no record for this month");
    expect(whyBlank(m("visits", null, { manual: true }))).toBe("Not added yet");
  });

  it("reads a rise in bench as worse and a rise in joiners as better", () => {
    expect(moveTone("down", 5)).toBe("worse");
    expect(moveTone("up", 5)).toBe("better");
    expect(moveTone("flat", 5)).toBe("same");
    expect(moveTone("up", 0)).toBe("same");
  });

  it("says what was added by hand", () => {
    const a = m("shortlisted", 40, { in_orbit: 15, added: [{ user_id: 1, name: "Amit Yadav", n: 25 }] });
    expect(madeOf(a)).toBe("15 in Orbit + 25 added by Amit Yadav");
    expect(madeOf(m("shortlisted", 15))).toBeNull();
  });

  it("builds the funnel against the biggest step", () => {
    const f = funnelOf([m("screened", 200), m("submitted", 50), m("shortlisted", null), m("selected", 3)]);
    expect(f.map((x) => [x.metric.key, x.width, x.ofPrev])).toEqual([["screened", 100, null], ["submitted", 25, 25], ["shortlisted", 0, null], ["selected", 2, null]]);
  });

  it("does not judge a running month against a whole one", () => {
    const base = { label: "Dec 2026", previous_label: "Nov 2026", reasons: { total: 0, sides: {}, items: [] },
      metrics: [m("submitted", 18, { label: "Submitted", previous: 62, change: -44 })] } as unknown as Report;
    expect(notesFor({ ...base, running: true })).toEqual([]);
    expect(notesFor({ ...base, running: false })[0]).toMatchObject({ tone: "warn", metric: "submitted" });
  });

  it("sends a blank as remove and 0 as 0", () => {
    expect(entryNumbers({ visits: "0", meetings: "", shortlisted: "25" }).numbers).toEqual({ visits: 0, meetings: null, shortlisted: 25 });
    expect(entryNumbers({ visits: "-1" }).problem).toBeTruthy();
    expect(entryNumbers({ visits: "2.5" }).problem).toBeTruthy();
  });

  it("leaves out people outside RMG who did nothing this month", () => {
    const who = (user_id: number, is_rmg: boolean, screened: number | null) => ({ user_id, name: `P${user_id}`, is_rmg, figures: { screened } });
    const all = [who(1, true, 0), who(2, false, 3), who(3, false, 0), who(4, false, null)];
    expect(peopleShown(all).map((p) => p.user_id)).toEqual([1, 2]);
    expect(peopleShown(all, 3).map((p) => p.user_id)).toEqual([1, 2, 3]);
  });
});

describe("Manage names", () => {
  const row = (user_id: number, automatic: boolean, shown: boolean) =>
    ({ user_id, name: `P${user_id}`, is_rmg: false, login_off: false, automatic, shown, screened: 0 });
  it("sends the names taken out and the names put in, nothing else", () => {
    const now = [row(1, true, true), row(2, true, false), row(3, false, true), row(4, false, false)];
    expect(namesPayload(now)).toEqual({ hidden: [2], added: [3] });
  });
  it("knows when nothing changed", () => {
    const was = [row(1, true, true), row(2, true, true)];
    expect(namesChanged(was, was.map((r) => ({ ...r })))).toBe(false);
    expect(namesChanged(was, [...was, row(9, false, false)])).toBe(false);
    expect(namesChanged(was, [was[0], { ...was[1], shown: false }])).toBe(true);
  });
  it("always shows a name Admin put in", () => {
    const people = [{ user_id: 7, name: "New", is_rmg: false, put_in: true, figures: { screened: 0 } }];
    expect(peopleShown(people)).toHaveLength(1);
  });
});
