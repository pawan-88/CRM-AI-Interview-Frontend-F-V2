import { describe, expect, it } from "vitest";
import { crmNavItemActive, visibleNavItems, type Me } from "./CrmApp";
import { joinInterviews, type CrmNavItem } from "./nav";

type Tabs = Record<string, string>;
const me = (roles: string[], tabs?: Tabs, more: object = {}): Me => ({
  id: 1, username: "u", full_name: "U", email: "u@k.in", roles, display_roles: roles,
  access: { full: false, visible_tabs: tabs ? Object.keys(tabs) : null, tabs: tabs ?? {}, fields: {}, ...more },
} as unknown as Me);
const paths = (items: CrmNavItem[]) => items.map((n) => n.path);
/** Every page a menu leads to: its entries, and the pages inside a joined entry. */
const pages = (items: CrmNavItem[]) => items.flatMap((n) => paths(n.members ?? [n]));

const LOGINS: [string, Me][] = [
  ...["CEO", "Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"].map((r) => [r, me([r])] as [string, Me]),
  ["RMG set in Access Control", me(["RMG"], { dashboard: "view", calendar: "edit", "my-interviews": "edit" })],
  ["RMG without the calendar", me(["RMG"], { dashboard: "view", "my-interviews": "edit" })],
  ["GM", me(["GM"], { dashboard: "view", calendar: "view", "my-interviews": "edit", timesheets: "edit" })],
  ["Interviewer", me(["Interviewer"], { "my-interviews": "edit" })],
  ["Hiring Manager", me(["Hiring Manager"], { dashboard: "view", opportunities: "view", "my-interviews": "edit" })],
  ["Employee + Interviewer", me(["Employee", "Interviewer"], { "my-workspace": "edit", "my-interviews": "edit" })],
  ["Employee", me(["Employee"], { "my-workspace": "edit" })],
];

describe("Interviews: one menu entry, nobody's access changes", () => {
  it.each(LOGINS)("%s reaches exactly the same pages as before", (_name, login) => {
    const before = visibleNavItems(login);
    const after = joinInterviews(before);
    expect(pages(after).sort()).toEqual(paths(before).sort());
    const both = paths(before).includes("calendar") && paths(before).includes("my-interviews");
    expect(after.length).toBe(before.length - (both ? 1 : 0));
    expect(after.some((n) => n.label === "Interviews")).toBe(both);
  });

  it("a login with one of the two pages keeps that entry and its own name", () => {
    const ta = joinInterviews(visibleNavItems(me(["TA"])));
    expect(ta.find((n) => n.path === "calendar")?.label).toBe("Interview Calendar");
    const panel = joinInterviews(visibleNavItems(me(["Interviewer"], { "my-interviews": "edit" })));
    expect(panel.find((n) => n.path === "my-interviews")?.label).toBe("My Interviews");
  });

  it("opens the asked page first and stays lit on both pages", () => {
    const list = visibleNavItems(me(["RMG"]));
    const staff = joinInterviews(list).find((n) => n.members)!;
    expect([staff.path, ...paths(staff.members!)]).toEqual(["calendar", "calendar", "my-interviews"]);
    expect(joinInterviews(list, "my-interviews").find((n) => n.members)!.path).toBe("my-interviews");
    for (const p of ["calendar", "my-interviews"]) expect(staff.members!.some((m) => crmNavItemActive(p, m.path))).toBe(true);
  });
});
