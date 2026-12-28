/** CRM sidebar / command-palette nav entries (shared, no CrmApp side effects). */
import type { ComponentType } from "react";
import {
  Armchair,
  KanbanSquare,
  BadgeCheck,
  GraduationCap,
  Home as HomeIcon,
  Target as TargetIcon,
  UserRound,
  HeartHandshake,
  NotebookPen,
  Percent,
  ReceiptIndianRupee,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarOff,
  Palmtree,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  History,
  FileText,
  LayoutDashboard,
  Network,
  Receipt,
  Sparkles,
  Inbox,
  Settings as SettingsIcon,
  Target,
  Mail,
  UserCog,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";

export type CrmNavItem = {
  path: string;
  label: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  roles: string[];
  /** Sidebar heading the entry sits under (employee sidebar, 11 Dec 2026). */
  group?: string;
  /** A joined entry (25 Dec 2026): the pages it opens as tabs, each still its own page. */
  members?: CrmNavItem[];
};

/** Sidebar entries — exported for light nav-merge tests and ⌘K palette. */
/**
 * The sidebar of an EMPLOYEE-ONLY login (27 Nov 2026, user rule: "every employee
 * login sees the same tabs"): fixed, never built from role grants — the Employee
 * role grants only My Workspace, which is why one person saw two entries and
 * another five. "Open positions" is the opportunities route (it renders the
 * employee view for such a login); My Interviews + the calendar appear only for
 * an Interviewer (their tab grant). PURE.
 */
export const EMPLOYEE_NAV: CrmNavItem[] = [
  // 11 Dec 2026 redesign — grouped by what the person wants: My day · My growth ·
  // My career · Interviewer. My Workspace stays a route (old links) but is not listed.
  { path: "", label: "Home", icon: HomeIcon, roles: [], group: "My day" },
  { path: "my-work", label: "My work", icon: NotebookPen, roles: [], group: "My day" },
  { path: "my-leave", label: "Leave", icon: Palmtree, roles: [], group: "My day" },
  // Task groups (21 Dec 2026) — the groups this person was added to.
  { path: "task-groups", label: "Task groups", icon: KanbanSquare, roles: [], group: "My day" },
  { path: "my-reports", label: "Reports & tests", icon: TargetIcon, roles: [], group: "My growth" },
  { path: "my-learning", label: "Learning", icon: GraduationCap, roles: [], group: "My growth" },
  { path: "my-profile", label: "My profile", icon: UserRound, roles: [], group: "My career" },
  { path: "opportunities", label: "Open positions", icon: Briefcase, roles: [], group: "My career" },
  { path: "refer-a-friend", label: "Refer a friend", icon: HeartHandshake, roles: [], group: "My career" },
  // Only when the login's Employees record is somebody's reporting manager
  // (`/api/me.manages_people`, 27 Nov 2026) — CrmApp filters it.
  { path: "my-team", label: "My team", icon: UsersRound, roles: [], group: "My team" },
  // Only for a mentor (someone's buddy) — CrmApp filters it (11 Dec 2026).
  { path: "my-mentees", label: "My mentees", icon: HeartHandshake, roles: [], group: "My team" },
  { path: "my-interviews", label: "Interviews I take", icon: ClipboardCheck, roles: [], group: "Interviewer" },
  { path: "calendar", label: "Interview Calendar", icon: CalendarClock, roles: [], group: "Interviewer" },
];
export const EMPLOYEE_INTERVIEWER_ONLY = new Set(["my-interviews", "calendar"]);

export const CRM_NAV: CrmNavItem[] = [
  { path: "", label: "Dashboard", icon: LayoutDashboard, roles: ["Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] },
  { path: "customers", label: "Customers", icon: Building2, roles: ["Admin", "Sales", "Sales_Head", "TA"] },
  // Task groups (21 Dec 2026) — team task management like IBM DOORS. Every login sees
  // the groups it was ADDED to (CrmApp shows the entry to everyone).
  { path: "task-groups", label: "Task groups", icon: KanbanSquare,
    roles: ["Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] },
  // Rate Card lives INSIDE each customer branch (Customers → Branches tab)
  // since Aug 2026 — no standalone sidebar page.
  { path: "opportunities", label: "Opportunities", icon: Target, roles: ["Admin", "Sales", "Sales_Head", "RMG", "TA"] },
  { path: "candidates", label: "Candidates", icon: Users, roles: ["Admin", "TA", "Sales", "Sales_Head"] },
  { path: "template-requests", label: "Template Requests", icon: FileText, roles: ["Admin", "TA", "RMG"] },
  { path: "profiles", label: "Candidate Profiles", icon: UsersRound, roles: ["Admin", "Sales", "Sales_Head", "RMG", "TA"] },
  // RMG Desk (25 Sep 2026): RMG / GM screen every TA-applied candidate
  // across opportunities. Visibility is the APPROVAL (`profile.rmg_screening`,
  // see CrmApp), not this role list — a GM custom role has no built-in role.
  { path: "screening-desk", label: "RMG Desk", icon: ClipboardCheck, roles: ["Admin", "RMG"] },
  // Talent Pool (16 Oct 2026): every candidate we have had, searched by skill.
  // TA · RMG / GM · Sales Head (user decision); a GM sees it through the
  // screening approval, like the RMG Desk (see CrmApp).
  // Bench & Deployed (23 Nov 2026): RMG / GM / CEO track every person, their
  // history, tasks, daily activity and resume. A GM sees it through the
  // screening approval (see CrmApp), like the RMG Desk.
  { path: "bench", label: "Bench & Deployed", icon: Armchair, roles: ["Admin", "CEO", "RMG"] },
  { path: "talent-pool", label: "Talent Pool", icon: Sparkles, roles: ["Admin", "TA", "RMG", "Sales_Head"] },
  // Careers applications (6 Nov 2026): every careers-page / apply-link / "send your
  // resume" candidate — channel, position, facts. TA · RMG by role; a GM through the
  // screening approval (see CrmApp), like the RMG Desk.
  { path: "careers-applications", label: "Careers Applications", icon: Inbox, roles: ["Admin", "TA", "RMG"] },
  // My Interviews (7 Oct 2026): the rounds this login takes as the panel. RMG
  // by role; everyone else (the Interviewer custom role, a TA who interviews)
  // through the `my-interviews` tab grant.
  { path: "my-interviews", label: "My Interviews", icon: ClipboardCheck, roles: ["Admin", "RMG"] },
  // My Workspace (23 Nov 2026): every employee's daily activity, tasks from RMG
  // and resume. The seeded "Employee" role grants it; Admin / CEO never see it
  // (see CrmApp).
  { path: "my-workspace", label: "My Workspace", icon: NotebookPen, roles: ["Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] },
  // Interview calendar. Deliberately NOT Sales/Sales_Head: booking and running
  // interviews is not their workflow, which is also why the upcoming-interviews
  // widget was removed from their dashboard.
  { path: "calendar", label: "Interview Calendar", icon: CalendarClock, roles: ["Admin", "CEO", "TA", "RMG"] },
  { path: "emails", label: "Emails", icon: Mail, roles: ["Admin", "CEO", "TA", "RMG", "Sales", "Sales_Head", "HR"] },
  // Activity Log moved into Settings → Activity Log (user decision, 26 Aug
  // 2026): it is an admin audit surface, not a daily working screen. The
  // `activity-log` route stays registered so old deep links still resolve.
  // Projects is the PROJECT HUB (Aug 2026): its tabs carry Project Employees,
  // Timesheets, Purchase Orders and Invoices — the old Timesheets sidebar
  // entry was replaced by this. Roles = union of everything the hub serves.
  { path: "projects", label: "Projects", icon: Briefcase,
    roles: ["Admin", "Sales", "Sales_Head", "HR", "Finance", "RMG", "TA"] },
  // Every invoice, with its filters, one click from the sidebar (20 Nov 2026, user
  // ask: "a new Invoices tab below Projects"). The same page as Projects ▸ Invoices;
  // the roles are the server's read gate (`INV_READ`: Finance · Sales Head · Sales).
  { path: "invoices", label: "Invoices", icon: FileText, roles: ["Admin", "Finance", "Sales", "Sales_Head"] },
  { path: "project-employees", label: "Project Employees", icon: Network, roles: ["Admin", "Sales", "Sales_Head", "HR", "Finance"] },
  // My Leave and Leave Applications live INSIDE Timesheets (the attendance
  // hub) since Aug 2026 — no standalone sidebar pages; routes stay for deep
  // links. TA is on Timesheets' roles ONLY for the My Leave tab: inside the
  // page, non-timesheet roles see just that tab.
  { path: "holidays", label: "Holidays", icon: CalendarOff, roles: ["Admin", "HR"] },
  // Company leave (11 Dec 2026): HR's desk — requests, who is away, leave policies by
  // role, balances. Staff reach their own leave and their team's requests on "My leave".
  { path: "leave-desk", label: "Leave Desk", icon: Palmtree, roles: ["Admin", "HR"] },
  { path: "my-leave", label: "My leave", icon: Palmtree, roles: ["Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] },
  { path: "pos", label: "Purchase Orders", icon: Receipt, roles: ["Admin", "Finance"] },
  // Every e-invoice (IRN recorded) for Finance and every Sales rung (21 Oct 2026).
  { path: "e-invoices", label: "E-invoices", icon: BadgeCheck, roles: ["Admin", "Finance", "Sales", "Sales_Head"] },
  // Every customer branch's received amounts in one place (16 Oct 2026).
  { path: "received-amounts", label: "Received Amount", icon: Wallet, roles: ["Finance"] },
  { path: "received-tds", label: "Received TDS", icon: Percent, roles: ["Finance"] },
  // Company expenses → net revenue on the CEO dashboard (4 Nov 2026).
  { path: "expenses", label: "Expenses", icon: ReceiptIndianRupee, roles: ["Admin", "Finance"] },
  // Financial Reports lives INSIDE Reports (Reports → Financial Reports tab)
  // and Payroll INSIDE Timesheets (Timesheets → Payroll tab) since Aug 2026 —
  // no standalone sidebar pages. Their routes stay for deep links.
  { path: "employees", label: "Employees", icon: UserCog, roles: ["Admin", "HR"] },
  { path: "reports", label: "Reports", icon: FileSpreadsheet, roles: ["Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] },
  { path: "users", label: "Access Control", icon: UserCog, roles: ["Admin", "CEO"] },
  { path: "settings", label: "Settings", icon: SettingsIcon, roles: ["Admin", "CEO"] },
];

/** Pages that normally open inside another page (Projects, Reports), so they have no menu
 *  entry. When Admin adds one to a single login it must show, so it gets one (24 Dec 2026). */
export const ADDED_ONLY_NAV: CrmNavItem[] = [
  { path: "timesheets", label: "Timesheets", icon: Clock, roles: [] },
  { path: "leave-applications", label: "Leave Applications", icon: CalendarOff, roles: [] },
  { path: "payroll", label: "Payroll", icon: Wallet, roles: [] },
  { path: "finance-reports", label: "Finance Reports", icon: FileSpreadsheet, roles: [] },
  { path: "tds", label: "TDS", icon: Percent, roles: [] },
  { path: "activity-log", label: "Activity Log", icon: History, roles: [] },
];

/** The two interview pages, joined in the menu (25 Dec 2026). */
export const INTERVIEW_PAGES = ["calendar", "my-interviews"];

/**
 * One "Interviews" entry instead of two — PURE, and it runs AFTER access is decided:
 * it only joins entries this login already has. With one of the two pages the entry
 * stays exactly as it was; with both, the entry opens the `first` page and the shell
 * prints the pages as tabs. Each page keeps its own address and permission.
 */
export function joinInterviews(items: CrmNavItem[], first = "calendar"): CrmNavItem[] {
  const pages = items.filter((n) => INTERVIEW_PAGES.includes(n.path));
  if (pages.length < 2) return items;
  const members = [...pages].sort((a, b) => Number(b.path === first) - Number(a.path === first));
  const joined: CrmNavItem = { ...pages[0], path: members[0].path, label: "Interviews", icon: CalendarClock, members };
  return items.flatMap((n) => (n === pages[0] ? [joined] : pages.includes(n) ? [] : [n]));
}
