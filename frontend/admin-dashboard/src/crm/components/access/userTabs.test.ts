import { describe, expect, it } from "vitest";
import { ivTabOpen, navException, pageHidden } from "../../accessRules";
import { canAct, crmTabVisibleFromMe, subTabChoice } from "../../useAccess";
import { draftOf, exceptionWords, fromRole, raisedKeys, roleLevels, rowsOf, sameDraft, setLevel, stateOf, toggleSection, toggleTab, type AccessPage } from "./userTabsModel";

const tab = (key: string, group = "CRM", default_roles: string[] = []) => ({ key, label: key, group, default_roles, subtabs: [] });
const page = (over: Partial<AccessPage> = {}): AccessPage => ({
  user_id: 5, roles: ["TA"], custom_roles: [], full: false, employee_only: false, role_configured: true,
  role_tabs: { emails: "view", candidates: "edit", reports: "view" }, role_iv_decides: false, also_open: ["task-groups"],
  exceptions: null, unticked_before: [], hide_only: [{ key: "leave-desk", label: "Leave Desk" }, { key: "my-work", label: "My work" }],
  tabs: [tab("emails"), tab("candidates"), tab("reports"), tab("pos"), tab("task-groups"), tab("iv:ats", "Interview Platform", ["TA"])],
  ...over,
});
const NONE = { add: {}, hide: [] };

describe("Roles & tabs tick list", () => {
  it("unticking a role tab hides it, ticking it back leaves nothing to save", () => {
    const p = page();
    const off = toggleTab(p, NONE, "emails");
    expect(off).toEqual({ add: {}, hide: ["emails"] });
    expect(stateOf(p, off, "emails")).toBe("hidden");
    expect(sameDraft(toggleTab(p, off, "emails"), NONE)).toBe(true);
  });
  it("ticking a tab the role does not give adds it, with a level", () => {
    const p = page();
    const on = toggleTab(p, NONE, "pos");
    expect(on.add).toEqual({ pos: "create" });
    expect(setLevel(p, on, "pos", "view").add).toEqual({ pos: "view" });
    expect(toggleTab(p, on, "pos")).toEqual(NONE);
    expect(setLevel(p, { add: { candidates: "create" }, hide: [] }, "candidates", "edit").add).toEqual({});
  });
  it("reads what a role gives when it has no permissions of its own", () => {
    const p = page({ role_configured: false, role_tabs: {} });
    expect(fromRole(p, "emails")).toBe(true);
    expect(fromRole(p, "pos")).toBe(false);
    expect(fromRole(p, "iv:ats")).toBe(true);
    expect(fromRole(page({ role_iv_decides: true }), "iv:ats")).toBe(false);
    expect(fromRole(p, "task-groups")).toBe(true);
  });
  it("opens an old-style list as the access it gives today", () => {
    const old = { add: { emails: "create", pos: "create" }, hide: [], legacy: true };
    expect(draftOf(page({ exceptions: old }))).toEqual({ add: { emails: "create", pos: "create" }, hide: [] });
    const now = draftOf(page({ exceptions: old }));
    expect(raisedKeys(page(), now)).toEqual(["emails"]);
    expect(roleLevels(page(), now).add).toEqual({ pos: "create" });
    expect(exceptionWords(now, 1)).toBe("1 extra · 1 with more rights");
    const bare = draftOf(page({ exceptions: old, role_configured: false, role_tabs: {} }));
    expect(bare.add).toEqual({ pos: "create" });
    expect(bare.hide).toContain("candidates");
    expect(bare.hide).not.toContain("iv:ats");
    expect(exceptionWords(old)).toMatch(/old-style/);
    expect(exceptionWords({ add: { pos: "view" }, hide: ["emails", "a"] })).toBe("2 hidden · 1 extra");
  });
  it("an employee login lists its own pages", () => {
    const p = page({ employee_only: true, roles: [], custom_roles: ["Employee"], role_tabs: { "my-workspace": "edit" } });
    const mine = rowsOf(p).filter((r) => r.group === "Employee pages").map((r) => r.key);
    expect(mine).toEqual(expect.arrayContaining(["my-work", "task-groups"]));
    expect(stateOf(p, toggleTab(p, NONE, "my-work"), "my-work")).toBe("hidden");
  });
  it("one section of a page can go on its own", () => {
    expect(toggleSection(NONE, "reports", "productivity").hide).toEqual(["reports/productivity"]);
  });
});

describe("what the person sees", () => {
  const me = (access: object, roles = ["TA"]) => ({ id: 5, username: "", full_name: "", email: "", roles, tab_access: null, access }) as never;
  const configured = { visible_tabs: ["candidates"], tabs: { candidates: "edit", pos: "view" }, hidden: ["emails", "reports/productivity"], added: ["pos"], fields: { reports: { "tab:productivity": "hidden" } } } as const;
  const byRole = { visible_tabs: null, tabs: { pos: "view" }, hidden: ["emails"], added: ["pos"], fields: {} } as const;
  it("hidden goes, added shows — with or without permissions on the role", () => {
    for (const a of [configured, byRole]) {
      expect(crmTabVisibleFromMe(me(a), "emails", true)).toBe(false);
      expect(crmTabVisibleFromMe(me(a), "pos", false)).toBe(true);
      expect(canAct(a as never, ["TA"], "emails", "view", true)).toBe(false);
      expect(canAct(a as never, ["TA"], "pos", "view", false)).toBe(true);
      expect(canAct(a as never, ["TA"], "pos", "edit", false)).toBe(false);
    }
    expect(crmTabVisibleFromMe(me(byRole), "candidates", true)).toBe(true);
    expect(subTabChoice({ ...configured, visible_tabs: null } as never, ["TA"], "reports", "productivity")).toBe("hide");
  });
  it("a saved link to a hidden page is refused too", () => {
    expect(pageHidden(configured as never, "emails?x=1")).toBe(true);
    expect(pageHidden({ hidden: ["bench"] }, "training/4")).toBe(true);
    expect(pageHidden({ hidden: ["leave-applications"] }, "leave-desk")).toBe(true);
    expect(pageHidden(configured as never, "candidates/3")).toBe(false);
    expect(pageHidden({ hidden: ["dashboard"] }, "")).toBe(false);
    expect(navException({ full: true, hidden: ["emails"] }, "emails")).toBe(null);
  });
  it("interview tabs follow the same rule", () => {
    expect(ivTabOpen({ hidden: ["iv:ats"], iv_decides: false }, "iv:ats", true, true)).toBe(false);
    expect(ivTabOpen({ tabs: { "iv:ats": "view" }, iv_decides: false }, "iv:ats", false, false)).toBe(true);
    expect(ivTabOpen({ tabs: {}, iv_decides: false }, "iv:ats", true, false)).toBe(true);
    expect(ivTabOpen({ tabs: {}, iv_decides: true }, "iv:ats", true, true)).toBe(false);
    expect(ivTabOpen(null, "iv:ats", true, true)).toBe(true);
  });
});
