/**
 * Task groups — the client's vocabulary and PURE helpers (21 Dec 2026).
 * Server: B-V2 `services/task_groups.py` (the rules live there; `moveProblem`
 * mirrors `move_problem` so a button can say why it is off before the click).
 */
export type Role = "Owner" | "Manager" | "Reviewer" | "Member" | "Viewer" | "Admin";
export type Status = "Not Started" | "In Progress" | "Blocked" | "Code Review" | "Completed";
export type Result = "Pass" | "Fail" | "Blocked" | "Not run";

export const ROLES: Role[] = ["Owner", "Manager", "Reviewer", "Member", "Viewer"];
export const STATUSES: Status[] = ["Not Started", "In Progress", "Blocked", "Code Review", "Completed"];
export const PRIORITIES = ["Low", "Medium", "High", "Critical"] as const;
export const RESULTS: Result[] = ["Pass", "Fail", "Blocked", "Not run"];
export const MIN_REASON = 5;

export type Member = { user_id: number; name: string; role: Role; designation?: string | null; added_by_name?: string | null; added_at?: string | null };
export type Can = Record<"manage_people" | "edit_group" | "archive" | "create_task" | "assign_others" | "edit_any_task"
  | "requirements" | "review" | "comment" | "specs" | "run_tests" | "delete_item", boolean>;

export type GroupRow = {
  id: number; name: string; description?: string | null; color?: string | null; project_id?: number | null;
  project_name?: string | null; archived: boolean; my_role: Role | null; members: { user_id: number; name: string; role: Role }[];
  counts: { total: number; open: number; blocked: number; review: number; overdue: number; mine_open: number; review_mine: number };
  created_by_name?: string | null; created_at?: string | null; updated_at?: string | null;
};

export type Counts = { by_status: Record<string, number>; total: number; open: number; done: number; overdue: number; blocked: number; done_pct: number };

export type Group = {
  id: number; name: string; description?: string | null; color?: string | null; project_id?: number | null; project_name?: string | null;
  archived: boolean; created_by_name?: string | null; created_at?: string | null; members: Member[]; my_role: Role; me: number;
  can: Can; counts: Counts;
};

export type Item = {
  id: number; kind: "task" | "requirement"; code: string; number: number; title: string; description?: string | null;
  status: Status | null; priority: string; assignee_id: number | null; assignee_name?: string | null;
  reviewer_id: number | null; reviewer_name?: string | null; due_date?: string | null; estimate_hours?: number | null;
  blocked_reason?: string | null; blocked_by_id?: number | null; blocked_by_code?: string | null; blocked_since?: string | null;
  requirement_id?: number | null; requirement_code?: string | null; parent_id?: number | null; parent_code?: string | null;
  review_note?: string | null; completed_at?: string | null; created_by?: number | null; created_by_name?: string | null;
  created_at?: string | null; updated_at?: string | null; comments?: number;
  coverage?: string | null; coverage_words?: string | null; tasks?: number; specs?: number;
};

export type LinkRef = { id: number; code: string; title: string; status?: Status | null };
export type FileRef = { url: string; name: string; size?: number | null };
export type Comment = { id: number; user_id: number | null; user_name?: string | null; body: string;
  mentions: { id: number; name?: string | null }[]; files: FileRef[]; created_at?: string | null };
export type SpecBrief = { id: number; code: string; title: string; version: number; requirement_id?: number | null; task_id?: number | null;
  requirement_code?: string | null; task_code?: string | null; created_by_name?: string | null;
  file: SpecFile | null; cases: number; results: Record<Result, number>; updated_at?: string | null };
export type SpecFile = { id: number; version: number; name: string; url: string; size?: number | null; note?: string | null;
  uploaded_by_name?: string | null; uploaded_at?: string | null };
export type Case = { id: number; code: string; number: number; title: string; steps?: string | null; expected?: string | null;
  last_result: Result; last_note?: string | null; last_run_at?: string | null; last_run_by_name?: string | null };
export type SpecDetail = SpecBrief & { description?: string | null; created_at?: string | null; files: SpecFile[]; case_rows: Case[];
  runs: { case?: string | null; result: Result; note?: string | null; by?: string | null; at?: string | null }[] };

export type ItemDetail = Omit<Item, "comments" | "tasks" | "specs"> & {
  comments: Comment[];
  activity: { action: string; detail?: string | null; user_name?: string | null; at?: string | null }[];
  subtasks: LinkRef[]; blocks: LinkRef[]; tasks?: LinkRef[]; specs: SpecBrief[];
  moves: Record<string, string | null>; can_edit: boolean; can_delete: boolean;
};

export const STATUS_LOOK: Record<Status, { dot: string; chip: string; col: string; text: string; hint: string }> = {
  "Not Started": { dot: "bg-slate-500", chip: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200",
    col: "border-t-slate-400", text: "text-slate-700 dark:text-slate-200", hint: "Waiting to be picked up" },
  "In Progress": { dot: "bg-blue-600", chip: "bg-blue-100 text-blue-800 ring-blue-300 dark:bg-blue-900/40 dark:text-blue-100",
    col: "border-t-blue-500", text: "text-blue-800 dark:text-blue-200", hint: "Someone is working on it" },
  Blocked: { dot: "bg-red-600", chip: "bg-red-100 text-red-800 ring-red-300 dark:bg-red-900/40 dark:text-red-100",
    col: "border-t-red-500", text: "text-red-800 dark:text-red-200", hint: "Cannot move until something is cleared" },
  "Code Review": { dot: "bg-purple-600", chip: "bg-purple-100 text-purple-800 ring-purple-300 dark:bg-purple-900/40 dark:text-purple-100",
    col: "border-t-purple-500", text: "text-purple-800 dark:text-purple-200", hint: "Waiting for the reviewer" },
  Completed: { dot: "bg-emerald-600", chip: "bg-emerald-100 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-100",
    col: "border-t-emerald-500", text: "text-emerald-800 dark:text-emerald-200", hint: "Reviewed and done" },
};

export const ROLE_LOOK: Record<Role, { chip: string; hint: string }> = {
  Owner: { chip: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-100", hint: "Made the group — people, settings, archive / delete" },
  Manager: { chip: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-100", hint: "Adds people, manages every task" },
  Reviewer: { chip: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-100", hint: "Approves Code Review, creates and gives tasks" },
  Member: { chip: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200", hint: "Works the tasks given to them" },
  Viewer: { chip: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-100", hint: "Reads only — follows progress" },
  Admin: { chip: "bg-slate-800 text-white", hint: "Admin / CEO — sees every group" },
};

export const PRIORITY_LOOK: Record<string, string> = {
  Low: "text-slate-600 dark:text-slate-300", Medium: "text-blue-700 dark:text-blue-300",
  High: "text-amber-700 dark:text-amber-300", Critical: "text-red-700 dark:text-red-300",
};

export const RESULT_LOOK: Record<Result, string> = {
  Pass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100",
  Fail: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-100",
  Blocked: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-100",
  "Not run": "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
};

export const COVERAGE_LOOK: Record<string, string> = {
  covered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-100",
  not_run: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  failing: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-100",
  no_test: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-100",
  no_task: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-100",
};

export const LEADS: Role[] = ["Owner", "Manager", "Admin"];

/** Is this task "theirs": given to them, or made by them with nobody on it. PURE (server twin `owns_task`). */
export function ownsTask(it: Pick<Item, "assignee_id" | "created_by">, me: number): boolean {
  return it.assignee_id === me || (it.assignee_id == null && it.created_by === me);
}

/** Why this move is refused — the server's `move_problem`, word for word. PURE. */
export function moveProblem(role: Role | null, me: number, it: Pick<Item, "kind" | "status" | "assignee_id" | "created_by" | "reviewer_id">,
  to: Status, opts: { reason?: string; reviewerId?: number | null } = {}): string | null {
  if (!role || role === "Viewer") return "Viewers can only read this group.";
  if (it.kind === "requirement") return "A requirement has no status of its own — move its tasks.";
  if (to === it.status) return `It is already ${to}.`;
  if (role === "Member" && !ownsTask(it, me)) return "You can move only the tasks given to you.";
  const reason = (opts.reason || "").trim();
  if (to === "Blocked" && reason.length < MIN_REASON) return "Say why it is blocked (at least 5 characters) — the Owner and Managers are told.";
  if (to === "Code Review" && !(opts.reviewerId || it.reviewer_id)) return "Pick a reviewer for the Code Review.";
  if (to === "Completed") {
    if (LEADS.includes(role)) return null;
    if (role === "Reviewer" && it.status === "Code Review") return null;
    if (role === "Reviewer") return "A Reviewer completes a task from Code Review.";
    return "Completed comes after the review — send it to Code Review.";
  }
  if (it.status === "Code Review" && (to === "In Progress" || to === "Not Started") && !ownsTask(it, me) && reason.length < MIN_REASON) {
    return "Say what to change before sending it back (at least 5 characters).";
  }
  return null;
}

/** What a move needs asked before it is sent. PURE. */
export function moveNeeds(it: Pick<Item, "status" | "assignee_id" | "created_by" | "reviewer_id">, to: Status, me: number):
  "reason" | "reviewer" | "send_back" | "complete_note" | null {
  if (to === "Blocked") return "reason";
  if (to === "Code Review") return "reviewer";
  if (it.status === "Code Review" && (to === "In Progress" || to === "Not Started") && !ownsTask(it, me)) return "send_back";
  if (to === "Completed" && it.status === "Code Review") return "complete_note";
  return null;
}

export type BoardFilter = { mine: boolean; q: string; priority: string; assignee: string };
export const EMPTY_FILTER: BoardFilter = { mine: false, q: "", priority: "", assignee: "" };

/** Board columns, filtered and ordered (overdue, then priority, then code). PURE. */
export function boardColumns(items: Item[], f: BoardFilter, me: number, today: string): Record<Status, Item[]> {
  const q = f.q.trim().toLowerCase();
  const rank: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const out = Object.fromEntries(STATUSES.map((s) => [s, [] as Item[]])) as Record<Status, Item[]>;
  for (const it of items) {
    if (it.kind !== "task" || !it.status) continue;
    if (f.mine && it.assignee_id !== me && it.reviewer_id !== me) continue;
    if (f.priority && it.priority !== f.priority) continue;
    if (f.assignee === "none" ? it.assignee_id != null : f.assignee && String(it.assignee_id) !== f.assignee) continue;
    if (q && !`${it.code} ${it.title} ${it.assignee_name || ""}`.toLowerCase().includes(q)) continue;
    out[it.status].push(it);
  }
  for (const s of STATUSES) {
    out[s].sort((a, b) => Number(isOverdue(b, today)) - Number(isOverdue(a, today))
      || (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9) || a.number - b.number);
  }
  return out;
}

export function isOverdue(it: Pick<Item, "due_date" | "status">, today: string): boolean {
  return !!it.due_date && it.status !== "Completed" && it.due_date < today;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 86_400_000));
}

export const initialsOf = (name?: string | null) =>
  (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

const AVATAR = ["bg-blue-600", "bg-purple-600", "bg-teal-600", "bg-amber-600", "bg-rose-600", "bg-sky-600", "bg-emerald-600", "bg-slate-600"];
export const avatarColor = (id: number | null | undefined) => AVATAR[Math.abs(Number(id || 0)) % AVATAR.length]!;

/** Turn "@Kiran please look" + the picked people into the mention ids that stay in the text. PURE. */
export function mentionIds(body: string, picked: { id: number; name: string }[]): number[] {
  const low = body.toLowerCase();
  return picked.filter((p) => low.includes(`@${p.name.split(" ")[0]!.toLowerCase()}`)).map((p) => p.id);
}

/** Actions shown as words for the activity list. */
export const ACTION_WORDS: Record<string, string> = {
  GROUP_CREATED: "created the group", GROUP_EDITED: "changed the group", GROUP_ARCHIVED: "archived the group",
  GROUP_RESTORED: "restored the group", MEMBER_ADDED: "added", MEMBER_ROLE: "changed a role", MEMBER_REMOVED: "removed",
  MEMBER_LEFT: "left the group", ITEM_CREATED: "added", ITEM_EDITED: "edited", ITEM_DELETED: "deleted", STATUS: "moved",
  COMMENT: "commented", SPEC_CREATED: "created test spec", SPEC_EDITED: "edited test spec", SPEC_DELETED: "deleted test spec",
  SPEC_FILE: "uploaded", CASE_SAVED: "saved test case", CASE_DELETED: "deleted test case", TEST_RUN: "ran",
};
