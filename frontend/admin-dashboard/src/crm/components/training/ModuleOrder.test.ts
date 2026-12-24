import { describe, expect, it } from "vitest";
import { moveItem, sameOrder, withLockedFirst } from "./ModuleOrder";

describe("module order helpers", () => {
  it("moves one item and clamps", () => {
    expect(moveItem([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, 9)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2], 5, 0)).toEqual([1, 2]);
  });
  it("compares orders", () => {
    expect(sameOrder([1, 2], [1, 2])).toBe(true);
    expect(sameOrder([2, 1], [1, 2])).toBe(false);
  });
  it("keeps started modules first, in today's order", () => {
    expect(withLockedFirst([3, 1, 2], new Set([1]), [1, 2, 3])).toEqual([1, 3, 2]);
  });
});
