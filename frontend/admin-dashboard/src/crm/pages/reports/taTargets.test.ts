import { describe, expect, it } from "vitest";
import { draftOf, goLine, monthTotal, parseDraft, quickRanges, rangeLabel, sameTarget, targetWords, targetedFigures, workedOut } from "./taTargetsModel";
import type { Board, Month, Progress } from "./taTargetsModel";

const p = (x: Partial<Progress>): Progress => ({ target: 10, actual: 4, pct: 40, state: "behind", to_go: 6, per_day: null, ...x });

describe("TA targets", () => {
  it("shows what a blank box will mean, never a fraction", () => {
    expect(workedOut({ day: "10" }, "week", 23)).toBe(50);
    expect(workedOut({ day: "10" }, "month", 23)).toBe(230);
    expect(workedOut({ week: "50" }, "day", 23)).toBe(10);
    expect(workedOut({ day: "10", week: "40" }, "month", 23)).toBe(184);
    expect(workedOut({ month: "2" }, "day", 23)).toBeNull();
    expect(workedOut({ month: "2" }, "week", 23)).toBeNull();
    expect(workedOut({}, "month", 23)).toBeNull();
  });
  it("checks the form the way the server does", () => {
    expect(parseDraft({ day: "5", month: "" })).toEqual({ target: { day: 5 }, problem: null });
    expect(parseDraft({ day: "0" }).problem).toContain("whole number");
    expect(parseDraft({ day: "1.5" }).problem).toContain("whole number");
    expect(parseDraft({ day: "60", week: "50" }).problem).toContain("day target is more than the week target");
    expect(draftOf({ day: 5 })).toEqual({ day: "5" });
    expect(monthTotal({ day: "10" }, 21)).toBe(210);
    expect(monthTotal({ day: "10", month: "150" }, 21)).toBe(150);
    expect(monthTotal({}, 21)).toBeNull();
  });
  it("offers the months in one click, six months ahead included", () => {
    const names = ["Dec 2026", "Jan 2027", "Feb 2027", "Mar 2027", "Apr 2027", "May 2027", "Jun 2027", "Jul 2027"];
    const keys = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07"];
    const months: Month[] = keys.map((key, i) => ({ key, label: names[i], days: 21 }));
    const said = Object.fromEntries(quickRanges(months).map((q) => [q.label, q.range.to == null ? null : rangeLabel(months[q.range.from], months[q.range.to])]));
    expect(said).toEqual({
      "This month": "Dec 2026", "Next month": "Jan 2027", "Next 3 months": "Jan – Mar 2027", "Next 6 months": "Jan – Jun 2027",
      "Till financial year end": "Dec 2026 – Mar 2027", "From now, until I change it": null,
    });
    expect(targetWords({ week: 40, day: 10 })).toBe("10 a day, 40 a week");
    expect(targetWords(undefined)).toBe("no target");
    expect(sameTarget({ day: 5 }, { day: 5 })).toBe(true);
    expect(sameTarget({ day: 5 }, undefined)).toBe(false);
  });
  it("says what is left in plain words", () => {
    expect(goLine(p({}))).toBe("6 left");
    expect(goLine(p({ per_day: 3 }))).toBe("6 left · 3 a day");
    expect(goLine(p({ state: "missed" }))).toBe("6 short");
    expect(goLine(p({ actual: 12, to_go: 0, state: "done" }))).toBe("2 over");
    expect(goLine(p({ target: null }))).toBe("");
  });
  it("only gives a column to figures somebody has a target on", () => {
    const b = { figures: [{ key: "a" }, { key: "b" }], totals: { a: { target: 5 }, b: { target: null } } } as unknown as Board;
    expect(targetedFigures(b).map((f) => f.key)).toEqual(["a"]);
  });
});
