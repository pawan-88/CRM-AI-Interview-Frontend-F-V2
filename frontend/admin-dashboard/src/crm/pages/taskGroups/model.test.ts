import { describe, expect, it } from "vitest";
import { boardColumns, EMPTY_FILTER, isOverdue, mentionIds, moveNeeds, moveProblem, ownsTask, type Item } from "./model";

const task = (o: Partial<Item>): Item => ({
  id: 1, kind: "task", code: "TASK-001", number: 1, title: "Pairing", status: "In Progress", priority: "Medium",
  assignee_id: 2, reviewer_id: null, created_by: 1, ...o,
} as Item);

describe("task group rules (mirror of the server's move_problem)", () => {
  it("lets a member move only their own task, and asks a reason / reviewer", () => {
    const t = task({});
    expect(ownsTask(t, 2)).toBe(true);
    expect(moveProblem("Viewer", 4, t, "Completed")).toMatch(/only read/);
    expect(moveProblem("Member", 5, t, "Code Review", { reviewerId: 3 })).toMatch(/only the tasks given/);
    expect(moveProblem("Member", 2, t, "Blocked")).toMatch(/Say why/);
    expect(moveProblem("Member", 2, t, "Blocked", { reason: "waiting for logs" })).toBeNull();
    expect(moveProblem("Member", 2, t, "Code Review")).toMatch(/reviewer/);
    expect(moveProblem("Member", 2, t, "Completed")).toMatch(/after the review/);
    expect(moveProblem("Owner", 1, t, "Completed")).toBeNull();
    const rev = task({ status: "Code Review", reviewer_id: 3 });
    expect(moveProblem("Reviewer", 3, rev, "Completed")).toBeNull();
    expect(moveProblem("Reviewer", 3, rev, "In Progress")).toMatch(/what to change/);
    expect(moveNeeds(rev, "In Progress", 3)).toBe("send_back");
    expect(moveNeeds(t, "Blocked", 2)).toBe("reason");
  });

  it("builds the board: mine, overdue first, then priority", () => {
    const items = [
      task({ id: 1, number: 1, priority: "Low", due_date: "2026-01-01" }),
      task({ id: 2, number: 2, priority: "Critical" }),
      task({ id: 3, number: 3, assignee_id: 9, status: "Blocked" }),
      task({ id: 4, number: 4, kind: "requirement", status: null }),
    ];
    const cols = boardColumns(items, EMPTY_FILTER, 2, "2026-12-21");
    expect(cols["In Progress"].map((i) => i.id)).toEqual([1, 2]);
    expect(cols.Blocked.map((i) => i.id)).toEqual([3]);
    expect(boardColumns(items, { ...EMPTY_FILTER, mine: true }, 2, "2026-12-21").Blocked).toEqual([]);
    expect(isOverdue(items[0]!, "2026-12-21")).toBe(true);
  });

  it("keeps only the @mentions left in the text", () => {
    expect(mentionIds("@Kiran please look", [{ id: 3, name: "Kiran Patil" }, { id: 4, name: "Anil" }])).toEqual([3]);
  });
});
