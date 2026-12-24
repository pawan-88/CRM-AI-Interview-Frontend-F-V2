/**
 * One person's own tab exceptions, read from `/api/me.access` (24 Dec 2026) — PURE,
 * with no CRM import, so the top bar can use it too.
 *
 *   hidden — tabs Admin / CEO took away from this login (`tab` or `tab/section`);
 *            always wins, and the server refuses them as well;
 *   added  — tabs opened for this login that its roles do not give.
 *
 * Everything not named here follows the role, so newly built tabs do too.
 */
export type ExceptionAccess = {
  full?: boolean;
  tabs?: Record<string, string>;
  hidden?: string[];
  added?: string[];
  /** The roles (or an old saved list) decide the whole Interview Platform. */
  iv_decides?: boolean;
} | null | undefined;

export function tabHidden(access: ExceptionAccess, key: string): boolean {
  return !!access && !access.full && (access.hidden ?? []).includes(key);
}

export function tabAdded(access: ExceptionAccess, key: string): boolean {
  return !!access && !access.full && (access.added ?? []).includes(key);
}

/** The menu's answer when the person has an exception for this page; null = follow the role. */
export function navException(access: ExceptionAccess, path: string): boolean | null {
  const key = path || "dashboard";
  if (key === "dashboard") return null;
  if (tabHidden(access, key)) return false;
  // Leave Desk works on Leave Applications: without that tab it has nothing to show.
  if (key === "leave-desk" && tabHidden(access, "leave-applications")) return false;
  return tabAdded(access, key) ? true : null;
}

/** Pages that belong to another tab's menu entry. */
const PAGE_OF: Record<string, string> = { training: "bench" };

/** Is the page at this CRM path switched off for this login? (A typed or saved link.) */
export function pageHidden(access: ExceptionAccess, path: string): boolean {
  const first = (path || "").split(/[/?]/)[0];
  return !!first && navException(access, PAGE_OF[first] ?? first) === false;
}

/** Interview Platform tab: hidden → no; granted → yes; else the role rule, unless the
 *  roles' own ticks decide the platform. `legacy` = the answer for an older server. */
export function ivTabOpen(access: ExceptionAccess, key: string, roleOk: boolean, legacy: boolean): boolean {
  if (!access || access.iv_decides === undefined) return legacy;
  if (tabHidden(access, key)) return false;
  if (access.full) return roleOk;
  if (access.tabs?.[key]) return true;
  return access.iv_decides ? false : roleOk;
}
