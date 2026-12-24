/**
 * Users ▸ Manage ▸ Roles & tabs (24 Dec 2026) — PURE rules of the tick list.
 *
 * A tick is compared with what the person's roles give, and only the difference is
 * saved: `hide` (their role gives it, this login does not get it) and `add` (the
 * other way round, with a level). So a role change or a new tab keeps reaching them.
 */
import { MANAGEABLE_TABS, isSuperAdmin, tabPermittedByRole } from "../../../lib/rbac";
import { CRM_NAV, EMPLOYEE_NAV } from "../../nav";
import { modeSatisfies, type AccessMode } from "../../useAccess";
import { IV_MODULE, MODULE_ORDER, moduleOf } from "../TabPermissionMatrix";

export type Section = { key: string; label: string; off_in_role: boolean };
export type AccessTab = { key: string; label: string; group?: string; default_roles?: string[]; subtabs: Section[] };
export type AccessPage = {
  user_id: number;
  roles: string[];
  custom_roles: string[];
  full: boolean;
  employee_only: boolean;
  /** At least one of their roles has its own permissions set. */
  role_configured: boolean;
  role_tabs: Record<string, string>;
  role_iv_decides: boolean;
  /** Open by role / membership / the RMG approval, not by a tab tick. */
  also_open: string[];
  exceptions: { add: Record<string, string>; hide: string[]; legacy: boolean } | null;
  /** Old-style save: the role's tabs that were not in the saved list. */
  unticked_before: string[];
  tabs: AccessTab[];
  hide_only: { key: string; label: string }[];
};
export type Draft = { add: Record<string, string>; hide: string[] };

export const EMPLOYEE_GROUP = "Employee pages";
export const GROUPS = [EMPLOYEE_GROUP, ...MODULE_ORDER.filter((m) => m !== "Administration"), "Administration"];

/** Where a tab without a menu entry of its own is found. */
export const WHERE: Record<string, string> = {
  requirements: "inside Opportunities", "rate-cards": "inside Customers ▸ branch", "branch-policy": "inside Customers",
  timesheets: "inside Projects", "leave-applications": "inside Timesheets · Leave Desk", payroll: "inside Timesheets",
  "finance-reports": "inside Reports", tds: "from an invoice", "activity-log": "inside Settings",
  "project-employees": "inside Customers / Projects", pos: "inside Customers / Projects", holidays: "inside Customers",
};
const EMPLOYEE_PAGES = new Set(EMPLOYEE_NAV.map((n) => n.path).filter(Boolean));

/** Does the person get this tab with no exception at all? */
export function fromRole(p: AccessPage, key: string): boolean {
  if (p.also_open.includes(key)) return true;
  if (p.employee_only && EMPLOYEE_PAGES.has(key)) {
    return (key !== "my-interviews" && key !== "calendar") || !!p.role_tabs["my-interviews"];
  }
  if (key === "leave-desk") return fromRole(p, "leave-applications");
  if (p.role_tabs[key]) return true;
  if (key.startsWith("iv:") ? p.role_iv_decides : p.role_configured) return false;
  if (isSuperAdmin(p.roles)) return true;
  const tab = MANAGEABLE_TABS.find((t) => t.key === (key.startsWith("iv:") ? key : `crm:${key}`));
  if (tab) return tabPermittedByRole(tab, p.roles);
  return !!CRM_NAV.find((n) => n.path === key)?.roles.some((r) => p.roles.includes(r));
}

/** What opens on screen: the saved exceptions as a draft. An old list is turned into
 *  the same access it gives today — nothing changes until something is ticked. */
export function draftOf(p: AccessPage): Draft {
  const ex = p.exceptions;
  if (!ex) return { add: {}, hide: [] };
  if (!ex.legacy) return { add: { ...ex.add }, hide: [...ex.hide] };
  const known = new Set(p.tabs.map((t) => t.key));
  const add: Record<string, string> = {};
  for (const [k, mode] of Object.entries(ex.add)) {
    if (!known.has(k)) continue;
    if (p.role_tabs[k] ? !modeSatisfies(p.role_tabs[k], mode as AccessMode) : !fromRole(p, k)) add[k] = mode;
  }
  // With no configured role an old list WAS the whole access: the rest stays off.
  const listed = (k: string) => !!ex.add[k];
  const hide = p.role_configured || p.employee_only ? [] : p.tabs.map((t) => t.key)
    .filter((k) => !listed(k) && !p.also_open.includes(k) && fromRole(p, k)
      && (!k.startsWith("iv:") || Object.keys(ex.add).some((x) => x.startsWith("iv:"))));
  return { add, hide };
}

export type RowState = "role" | "extra" | "hidden" | "off";
export function stateOf(p: AccessPage, d: Draft, key: string): RowState {
  if (d.hide.includes(key)) return "hidden";
  if (key === "leave-desk" && d.hide.includes("leave-applications")) return "off";
  if (fromRole(p, key)) return "role";
  if (key === "leave-desk") return d.add["leave-applications"] ? "role" : "off";
  return d.add[key] ? "extra" : "off";
}
export const isOn = (s: RowState) => s === "role" || s === "extra";

/** Tick / untick one tab. An extra tab starts at full level, as it always did. */
export function toggleTab(p: AccessPage, d: Draft, key: string): Draft {
  const add = { ...d.add };
  if (isOn(stateOf(p, d, key))) {
    delete add[key];
    return { add, hide: fromRole(p, key) ? [...d.hide, key] : d.hide };
  }
  if (!fromRole(p, key)) add[key] = add[key] ?? "create";
  return { add, hide: d.hide.filter((k) => k !== key) };
}

/** The level shown: null when the role's own rules decide (no permissions set on it). */
export function levelOf(p: AccessPage, d: Draft, key: string): string | null {
  return d.add[key] ?? p.role_tabs[key] ?? null;
}
export function setLevel(p: AccessPage, d: Draft, key: string, mode: string): Draft {
  const add = { ...d.add, [key]: mode };
  if (p.role_tabs[key] && modeSatisfies(p.role_tabs[key], mode as AccessMode)) delete add[key];
  return { ...d, add };
}

export function toggleSection(d: Draft, tab: string, section: string): Draft {
  const key = `${tab}/${section}`;
  return { ...d, hide: d.hide.includes(key) ? d.hide.filter((k) => k !== key) : [...d.hide, key] };
}

const norm = (d: Draft) => JSON.stringify([Object.entries(d.add).sort(), [...d.hide].sort()]);
export const sameDraft = (a: Draft, b: Draft) => norm(a) === norm(b);

/** Tabs the role gives, at a higher level for this person. */
export const raisedKeys = (p: AccessPage, d: Draft) => Object.keys(d.add).filter((k) => p.role_tabs[k]);

/** Those tabs back at the role's own level. */
export function roleLevels(p: AccessPage, d: Draft): Draft {
  return { ...d, add: Object.fromEntries(Object.entries(d.add).filter(([k]) => !p.role_tabs[k])) };
}

/** "3 hidden · 1 extra" — "" when they simply follow their roles. */
export function exceptionWords(ex: { add: Record<string, string>; hide: string[]; legacy?: boolean } | null | undefined, raised = 0): string {
  if (!ex) return "";
  if (ex.legacy) return "old-style list — open and save it once";
  const add = Object.keys(ex.add).length - raised;
  return [ex.hide.length ? `${ex.hide.length} hidden` : "", add ? `${add} extra` : "", raised ? `${raised} with more rights` : ""].filter(Boolean).join(" · ");
}

export type Row = { key: string; label: string; group: string; where?: string; subtabs: Section[] };
/** Every row in reading order, grouped like the role editor. */
export function rowsOf(p: AccessPage): Row[] {
  const hideOnly = new Map(p.hide_only.map((h) => [h.key, h.label]));
  const label = (k: string, fallback: string) => (p.employee_only && EMPLOYEE_NAV.find((n) => n.path === k)?.label) || fallback;
  const rows: Row[] = p.tabs
    .filter((t) => !(p.employee_only && t.key === "my-workspace"))
    .map((t) => ({
      key: t.key, label: label(t.key, t.label.replace(/ \(.*\)$/, "")), where: WHERE[t.key],
      group: p.employee_only && EMPLOYEE_PAGES.has(t.key) ? EMPLOYEE_GROUP : moduleOf(t),
      // RMG Productivity is shown by role — no tick for someone who never gets it.
      subtabs: p.employee_only && EMPLOYEE_PAGES.has(t.key) ? [] : t.subtabs.filter((s) => s.key !== "rmg_productivity" || p.roles.includes("RMG")),
    }));
  if (p.employee_only) {
    for (const n of EMPLOYEE_NAV) {
      if (hideOnly.has(n.path)) rows.push({ key: n.path, label: n.label, group: EMPLOYEE_GROUP, subtabs: [] });
    }
  } else {
    rows.push({ key: "leave-desk", label: "Leave Desk", group: "HR", where: "needs Leave Applications", subtabs: [] });
  }
  return rows;
}
export { IV_MODULE };
