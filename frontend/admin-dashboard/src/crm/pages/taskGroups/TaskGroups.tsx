/**
 * Task groups — team task management like IBM DOORS (21 Dec 2026).
 *
 * `task-groups`      — the groups this login was added to (+ "New group" for a role that may create one).
 * `task-groups/:id`  — one group: Board · List · Requirements · Test specs · Traceability · Dashboard · Activity.
 * `?item=` / `?spec=` open a task / a test spec (the bell links carry them).
 * Server: B-V2 `routers/crm/task_groups.py` (a group answers 404 to anyone not in it).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, Archive, ArchiveRestore, Ban, ClipboardList, Download, FlaskConical, GitBranch, Kanban,
  LayoutDashboard, List, Plus, RefreshCw, Search, ShieldCheck, Users, UsersRound,
} from "lucide-react";
import { authFetch } from "../../../api/client";
import { DESK_CHANGED_EVENT, crmDelete, crmGet, crmPost } from "../../api";
import { useMe } from "../../CrmApp";
import { CrmLink, crmNavigate, useCrmParams } from "../../router";
import { ConfirmModal, ErrorBox, Spinner, inputCls, useToast } from "../../components/ui";
import { HERO_BTN, HERO_BTN_SOLID, PageHeader } from "../../components/PageHeader";
import { usePageTab } from "../../lib/pageState";
import { fmtDateTime12 } from "../../../lib/datetime";
import {
  ACTION_WORDS, COVERAGE_LOOK, EMPTY_FILTER, PRIORITIES, PRIORITY_LOOK, RESULT_LOOK, RESULTS, STATUSES, STATUS_LOOK,
  boardColumns, daysSince, isOverdue, moveProblem, todayIso,
  type BoardFilter, type Group, type GroupRow, type Item, type SpecBrief, type Status,
} from "./model";
import {
  Avatar, AvatarStack, CONTROL, CreateGroupDialog, MoveDialog, NewItemDialog, PeopleDialog, RoleChip, StatusChip, type Toast,
} from "./parts";
import { TaskDetailModal } from "./TaskDetail";
import { NewSpecDialog, SpecModal, SpecsTab } from "./Specs";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ------------------------------------------------------------------ list of groups

export function TaskGroupsPage() {
  const me = useMe();
  const [rows, setRows] = useState<GroupRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [canCreate, setCanCreate] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [all, setAll] = useState(false);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const load = useCallback(() => {
    crmGet<GroupRow[]>(`/api/task-groups${all ? "?all=true" : ""}`).then((r) => {
      setRows(r.data || []); setErr(null);
      const m = (r.meta || {}) as { can_create?: boolean; is_admin?: boolean };
      setCanCreate(!!m.can_create); setIsAdmin(!!m.is_admin);
    }).catch((e) => setErr(errText(e)));
  }, [all]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const on = () => load();
    window.addEventListener(DESK_CHANGED_EVENT, on);
    return () => window.removeEventListener(DESK_CHANGED_EVENT, on);
  }, [load]);
  const shown = useMemo(() => (rows || []).filter((g) => (showArchived || !g.archived)
    && (!q.trim() || `${g.name} ${g.project_name || ""} ${g.description || ""}`.toLowerCase().includes(q.trim().toLowerCase()))), [rows, q, showArchived]);
  const live = (rows || []).filter((g) => !g.archived);
  const mine = live.reduce((n, g) => n + g.counts.mine_open, 0);
  const reviews = live.reduce((n, g) => n + g.counts.review_mine, 0);
  const archivedCount = (rows || []).length - live.length;
  return (
    <div className="mx-auto max-w-[1600px] space-y-4">
      <PageHeader icon={UsersRound} accent="brand" eyebrow="Team work" title="Task groups"
        subtitle="Groups you were added to — tasks, requirements, test specifications and their status in one place."
        stats={[{ label: "groups", value: live.length }, { label: "my open tasks", value: mine }, { label: "reviews for me", value: reviews }]}
        actions={<>
          <button type="button" className={HERO_BTN} onClick={load}><RefreshCw size={15} /> Refresh</button>
          {canCreate && <button type="button" className={HERO_BTN_SOLID} onClick={() => setCreating(true)}><Plus size={15} /> New group</button>}
        </>}>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a group" className={`${CONTROL} w-full !pl-9`} aria-label="Find a group" />
          </div>
          {archivedCount > 0 && (
            <label className="inline-flex items-center gap-2 text-sm text-secondary">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived ({archivedCount})</label>
          )}
          {isAdmin && (
            <label className="inline-flex items-center gap-2 text-sm text-secondary">
              <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Every group (Admin)</label>
          )}
        </div>
      </PageHeader>
      {err && <ErrorBox error={err} onRetry={load} />}
      {!rows && !err && <Spinner />}
      {rows && shown.length === 0 && (
        <div className="rounded-card border border-dashed border-subtle bg-surface-1 p-10 text-center">
          <UsersRound size={36} className="mx-auto text-muted" aria-hidden />
          <p className="mt-3 text-lg font-semibold text-primary">{rows.length ? "No group matches" : "You are not in a task group yet"}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-secondary">
            {canCreate ? "Create a group, add your teammates and managers, and start adding tasks."
              : "When a Team Lead or Manager adds you to a group, it appears here and you are told by a bell and an email."}</p>
          {canCreate && <button type="button" onClick={() => setCreating(true)} className="mt-4 inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"><Plus size={15} />New group</button>}
        </div>
      )}
      {shown.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => <GroupCard key={g.id} g={g} />)}
        </div>
      )}
      {creating && <CreateGroupDialog meName={me.full_name || me.username} onClose={() => setCreating(false)}
        onDone={(id) => { setCreating(false); crmNavigate(`task-groups/${id}`); }} />}
    </div>
  );
}

function GroupCard({ g }: { g: GroupRow }) {
  const c = g.counts;
  const pct = c.total ? Math.round(((c.total - c.open) / c.total) * 100) : 0;
  return (
    <CrmLink to={`task-groups/${g.id}`} className={`group block rounded-card border border-subtle bg-surface-1 p-4 shadow-raised transition hover:-translate-y-0.5 hover:shadow-overlay ${g.archived ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-primary group-hover:text-brand-700">{g.name}</p>
          <p className="truncate text-xs text-muted">{[g.project_name, g.created_by_name && `by ${g.created_by_name}`].filter(Boolean).join(" · ") || "\u00a0"}</p>
        </div>
        {g.my_role && <RoleChip value={g.my_role} />}
      </div>
      {g.archived && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-100"><Archive size={11} />Archived · read only</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {c.mine_open > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-100">{c.mine_open} mine</span>}
        {c.review_mine > 0 && <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800 dark:bg-purple-900/40 dark:text-purple-100">{c.review_mine} to review</span>}
        {c.blocked > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-900/40 dark:text-red-100">{c.blocked} blocked</span>}
        {c.overdue > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-100">{c.overdue} overdue</span>}
        {!c.mine_open && !c.review_mine && !c.blocked && !c.overdue && <span className="text-xs text-muted">{c.total ? "Nothing waiting on you" : "No tasks yet"}</span>}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
      <div className="mt-3 flex items-center justify-between text-xs text-secondary">
        <AvatarStack people={g.members} max={5} size={26} />
        <span>{c.total - c.open} of {c.total} done · {g.members.length} people</span>
      </div>
    </CrmLink>
  );
}

// ------------------------------------------------------------------ one group

const TABS = [
  { key: "board", label: "Board", icon: Kanban }, { key: "list", label: "List", icon: List },
  { key: "requirements", label: "Requirements", icon: ShieldCheck }, { key: "specs", label: "Test specs", icon: FlaskConical },
  { key: "trace", label: "Traceability", icon: GitBranch }, { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "activity", label: "Activity", icon: Activity },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function readParam(k: string): number | null {
  const v = new URLSearchParams(window.location.search).get(k);
  return v && /^\d+$/.test(v) ? Number(v) : null;
}

export function TaskGroupPage() {
  const gid = Number(useCrmParams().id);
  const [toastNode, toast] = useToast();
  const [tab, setTab] = usePageTab<TabKey>("tab", "board", TABS.map((t) => t.key));
  const [group, setGroup] = useState<Group | null>(null);
  const [tasks, setTasks] = useState<Item[]>([]);
  const [reqs, setReqs] = useState<Item[]>([]);
  const [specs, setSpecs] = useState<SpecBrief[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [openItem, setOpenItem] = useState<number | null>(readParam("item"));
  const [openSpec, setOpenSpec] = useState<number | null>(readParam("spec"));
  const [newItem, setNewItem] = useState<null | { kind: "task" | "requirement"; requirement_id?: number | null }>(null);
  const [newSpec, setNewSpec] = useState(false);
  const [people, setPeople] = useState(false);
  const [confirm, setConfirm] = useState<null | "archive" | "delete">(null);
  const [delName, setDelName] = useState("");

  const load = useCallback(async () => {
    try {
      const [g, t, r, s] = await Promise.all([
        crmGet<Group>(`/api/task-groups/${gid}`), crmGet<Item[]>(`/api/task-groups/${gid}/items?kind=task`),
        crmGet<Item[]>(`/api/task-groups/${gid}/items?kind=requirement`), crmGet<SpecBrief[]>(`/api/task-groups/${gid}/specs`),
      ]);
      setGroup(g.data); setTasks(t.data || []); setReqs(r.data || []); setSpecs(s.data || []); setErr(null);
    } catch (e) { setErr(errText(e)); }
  }, [gid]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const on = () => { setOpenItem(readParam("item")); setOpenSpec(readParam("spec")); };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === "visible" && !openItem && !openSpec) void load(); }, 60_000);
    return () => window.clearInterval(t);
  }, [load, openItem, openSpec]);

  const setParam = (k: "item" | "spec", v: number | null) => {
    const u = new URL(window.location.href);
    if (v == null) u.searchParams.delete(k); else u.searchParams.set(k, String(v));
    window.history.replaceState(window.history.state, "", u.toString());
  };
  const showItem = (v: number | null) => { setOpenItem(v); setParam("item", v); };
  const showSpec = (v: number | null) => { setOpenSpec(v); setParam("spec", v); };

  if (err) return <div className="mx-auto max-w-[1600px]"><ErrorBox error={err} onRetry={() => void load()} /></div>;
  if (!group) return <Spinner />;
  const ro = group.archived;
  const c = group.counts;
  return (
    <div className="mx-auto max-w-[1800px] space-y-4">
      {toastNode}
      <PageHeader icon={UsersRound} accent="brand"
        eyebrow={<CrmLink to="task-groups" className="hover:underline">Task groups</CrmLink>}
        title={<span className="inline-flex flex-wrap items-center gap-2">{group.name}{ro && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">Archived · read only</span>}</span>}
        subtitle={[group.project_name, group.description].filter(Boolean).join(" · ") || `Created by ${group.created_by_name || "—"}`}
        stats={[{ label: "open", value: c.open }, { label: "blocked", value: c.blocked }, { label: "overdue", value: c.overdue }, { label: "done", value: `${c.done_pct}%` }]}
        actions={<>
          <button type="button" className={HERO_BTN} onClick={() => setPeople(true)}>
            <AvatarStack people={group.members} max={4} size={22} /> <Users size={15} /> {group.members.length}</button>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">You: {group.my_role}</span>
          {group.can.archive && <button type="button" className={HERO_BTN} onClick={() => setConfirm("archive")}>{ro ? <ArchiveRestore size={15} /> : <Archive size={15} />} {ro ? "Restore" : "Archive"}</button>}
          {!ro && group.can.create_task && <button type="button" className={HERO_BTN_SOLID} onClick={() => setNewItem({ kind: "task" })}><Plus size={15} /> New task</button>}
        </>}>
        <div className="flex flex-wrap gap-1 px-3 py-2" role="tablist" aria-label="Group views">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${tab === key ? "bg-brand-600 text-white" : "text-secondary hover:bg-surface-2"}`}>
              <Icon size={15} aria-hidden />{label}
              {key === "requirements" && reqs.length > 0 && <span className="text-xs opacity-80">{reqs.length}</span>}
              {key === "specs" && specs.length > 0 && <span className="text-xs opacity-80">{specs.length}</span>}
            </button>
          ))}
        </div>
      </PageHeader>

      {tab === "board" && <BoardView group={group} tasks={tasks} onOpen={showItem} onNew={() => setNewItem({ kind: "task" })} onMoved={(m) => { toast(m); void load(); }} toast={toast} reqs={reqs} />}
      {tab === "list" && <ListView group={group} tasks={tasks} onOpen={showItem} />}
      {tab === "requirements" && <RequirementsView group={group} reqs={reqs} onOpen={showItem}
        onNew={() => setNewItem({ kind: "requirement" })} onNewTask={(rid) => setNewItem({ kind: "task", requirement_id: rid })} />}
      {tab === "specs" && <SpecsTab group={group} specs={specs} onNew={() => setNewSpec(true)} onOpen={showSpec} />}
      {tab === "trace" && <TraceView gid={gid} onOpen={showItem} onOpenSpec={showSpec} />}
      {tab === "dashboard" && <DashboardView gid={gid} name={group.name} onOpen={showItem} />}
      {tab === "activity" && <ActivityView gid={gid} onOpen={showItem} />}

      {openItem != null && (
        <TaskDetailModal group={group} itemId={openItem} tasks={tasks} requirements={reqs} toast={toast}
          onClose={() => showItem(null)} onChanged={() => void load()} onOpen={(i) => showItem(i)}
          onOpenSpec={(s) => { showItem(null); showSpec(s); }} />
      )}
      {openSpec != null && <SpecModal group={group} specId={openSpec} toast={toast} onClose={() => showSpec(null)} onChanged={() => void load()} />}
      {newItem && <NewItemDialog group={group} kind={newItem.kind} requirements={reqs} preset={{ requirement_id: newItem.requirement_id }}
        onClose={() => setNewItem(null)} onDone={(it) => { setNewItem(null); toast(`${it.code} added.`); void load(); }} />}
      {newSpec && <NewSpecDialog group={group} requirements={reqs} tasks={tasks} onClose={() => setNewSpec(false)}
        onDone={(sid) => { setNewSpec(false); void load(); showSpec(sid); }} />}
      {people && <PeopleDialog group={group} toast={toast} onClose={() => setPeople(false)}
        onChanged={() => { void load().catch(() => crmNavigate("task-groups")); }} />}
      {confirm === "archive" && (
        <ConfirmModal title={ro ? "Restore this group?" : "Archive this group?"}
          message={ro ? "Everyone can work in it again." : "The group becomes read only for everyone. You can restore it later, or delete it."}
          confirmLabel={ro ? "Restore" : "Archive"} onClose={() => setConfirm(null)}
          secondaryLabel={ro && group.can.archive ? "Delete for good…" : undefined} onSecondary={() => setConfirm("delete")}
          onConfirm={async () => {
            try { const r = await crmPost(`/api/task-groups/${gid}/archive`, { archived: !ro }); toast(r.message || "Saved."); setConfirm(null); void load(); }
            catch (e) { toast(errText(e), "err"); }
          }} />
      )}
      {confirm === "delete" && (
        <ConfirmModal title="Delete this group?" danger confirmLabel="Delete for good" onClose={() => { setConfirm(null); setDelName(""); }}
          message={<div className="space-y-2"><p>Every task, requirement, test specification and comment goes. Type the group name to confirm.</p>
            <input value={delName} onChange={(e) => setDelName(e.target.value)} className={inputCls} placeholder={group.name} aria-label="Type the group name" /></div>}
          onConfirm={async () => {
            try { await crmDelete(`/api/task-groups/${gid}?confirm=${encodeURIComponent(delName)}`); toast("Group deleted."); crmNavigate("task-groups"); }
            catch (e) { toast(errText(e), "err"); }
          }} />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ board

function BoardView({ group, tasks, reqs, onOpen, onNew, onMoved, toast }: {
  group: Group; tasks: Item[]; reqs: Item[]; onOpen: (id: number) => void; onNew: (s: Status) => void; onMoved: (m: string) => void; toast: Toast;
}) {
  const [f, setF] = useState<BoardFilter>(EMPTY_FILTER);
  const [drag, setDrag] = useState<Item | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const [ask, setAsk] = useState<{ it: Item; to: Status } | null>(null);
  const today = todayIso();
  const cols = boardColumns(tasks, f, group.me, today);
  const people = group.members.filter((m) => m.role !== "Viewer");
  void reqs;
  const drop = async (to: Status) => {
    const it = drag; setDrag(null); setOver(null);
    if (!it || it.status === to) return;
    const needs = to === "Blocked" || to === "Code Review" || it.status === "Code Review";
    const problem = moveProblem(group.my_role, group.me, it, to, { reason: needs ? "xxxxx" : "", reviewerId: it.reviewer_id || (needs ? 1 : null) });
    if (problem) { toast(problem, "err"); return; }
    if (needs) { setAsk({ it, to }); return; }
    try { const r = await crmPost(`/api/task-groups/${group.id}/items/${it.id}/move`, { to }); onMoved(r.message || `Moved to ${to}.`); }
    catch (e) { toast(errText(e), "err"); }
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-card border border-subtle bg-surface-1 px-3 py-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Find a task" className={`${CONTROL} w-full !pl-9`} aria-label="Find a task" />
        </div>
        <button type="button" onClick={() => setF({ ...f, mine: !f.mine })}
          className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-inset ${f.mine ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>Only mine</button>
        <select value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} className={CONTROL} aria-label="Person">
          <option value="">Everyone</option><option value="none">Not given yet</option>
          {people.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
        </select>
        <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} className={CONTROL} aria-label="Priority">
          <option value="">Any priority</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <span className="ml-auto text-xs text-muted">Drag a card to move it · click to open</span>
      </div>
      <div className="grid gap-3 overflow-x-auto pb-2 lg:grid-cols-5" style={{ minWidth: 0 }}>
        {STATUSES.map((s) => {
          const l = STATUS_LOOK[s];
          return (
            <section key={s} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(s); } }} onDragLeave={() => setOver(null)} onDrop={() => void drop(s)}
              className={`flex min-h-[320px] min-w-[240px] flex-col rounded-card border-t-4 ${l.col} bg-surface-2/60 p-2 transition ${over === s ? "ring-2 ring-brand-400" : ""}`}>
              <header className="flex items-center justify-between px-1 pb-2">
                <span className={`flex items-center gap-1.5 text-sm font-bold ${l.text}`}><span className={`h-2 w-2 rounded-full ${l.dot}`} />{s}</span>
                <span className="rounded-full bg-surface-1 px-2 text-xs font-bold text-secondary">{cols[s].length}</span>
              </header>
              <div className="flex flex-1 flex-col gap-2">
                {cols[s].map((it) => (
                  <button key={it.id} type="button" draggable={!group.archived} onDragStart={() => setDrag(it)} onDragEnd={() => setDrag(null)} onClick={() => onOpen(it.id)}
                    className={`w-full rounded-card border bg-surface-1 p-2.5 text-left shadow-raised transition hover:shadow-overlay ${it.status === "Blocked" ? "border-red-300" : "border-subtle"}`}>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <b className="text-brand-700 dark:text-brand-300">{it.code}</b>
                      <span className={`font-bold ${PRIORITY_LOOK[it.priority]}`}>{it.priority}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm font-semibold text-primary">{it.title}</p>
                    {it.status === "Blocked" && it.blocked_reason && <p className="mt-1 line-clamp-2 text-xs text-red-700 dark:text-red-300"><Ban size={11} className="mr-1 inline" />{it.blocked_reason}</p>}
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="flex items-center gap-1.5">
                        {it.assignee_id ? <Avatar id={it.assignee_id} name={it.assignee_name} size={20} /> : <span className="italic">Not given</span>}
                        {it.requirement_code && <span className="rounded bg-amber-100 px-1 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-100">{it.requirement_code}</span>}
                      </span>
                      <span className="flex items-center gap-2">
                        {!!it.comments && <span title="Comments">💬 {it.comments}</span>}
                        {it.due_date && <span className={isOverdue(it, today) ? "font-bold text-red-700" : ""}>{it.due_date.slice(5)}</span>}
                      </span>
                    </div>
                    {it.status === "Code Review" && it.reviewer_name && <p className="mt-1 text-[11px] text-purple-700 dark:text-purple-300">Reviewer: {it.reviewer_name}</p>}
                  </button>
                ))}
                {cols[s].length === 0 && <p className="px-2 py-4 text-center text-xs text-muted">{l.hint}</p>}
                {s === "Not Started" && !group.archived && group.can.create_task && (
                  <button type="button" onClick={() => onNew(s)} className="rounded-control border border-dashed border-subtle py-2 text-sm font-semibold text-muted hover:bg-surface-1 hover:text-primary">+ Add task</button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {ask && <MoveDialog group={group} item={ask.it} to={ask.to} tasks={tasks} onClose={() => setAsk(null)} onDone={(m) => { setAsk(null); onMoved(m); }} />}
    </div>
  );
}

// ------------------------------------------------------------------ list

function ListView({ group, tasks, onOpen }: { group: Group; tasks: Item[]; onOpen: (id: number) => void }) {
  const [f, setF] = useState<BoardFilter>(EMPTY_FILTER);
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<"code" | "due" | "priority" | "status">("code");
  const today = todayIso();
  const cols = boardColumns(tasks, f, group.me, today);
  const rank: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const rows = STATUSES.flatMap((s) => (status && s !== status ? [] : cols[s])).sort((a, b) =>
    sort === "due" ? (a.due_date || "9999").localeCompare(b.due_date || "9999")
      : sort === "priority" ? (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9)
        : sort === "status" ? STATUSES.indexOf(a.status!) - STATUSES.indexOf(b.status!) : a.number - b.number);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-card border border-subtle bg-surface-1 px-3 py-2">
        <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Find a task" className={`${CONTROL} min-w-[200px] flex-1`} aria-label="Find a task" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={CONTROL} aria-label="Status"><option value="">Every status</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} className={CONTROL} aria-label="Person">
          <option value="">Everyone</option><option value="none">Not given yet</option>
          {group.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={CONTROL} aria-label="Sort">
          <option value="code">By number</option><option value="due">By due date</option><option value="priority">By priority</option><option value="status">By status</option>
        </select>
        <button type="button" onClick={async () => {
          const res = await authFetch(`/api/task-groups/${group.id}/export.csv`);
          if (!res.ok) return;
          const url = URL.createObjectURL(await res.blob()); const a = document.createElement("a");
          a.href = url; a.download = `${group.name} tasks.csv`; a.click(); URL.revokeObjectURL(url);
        }} className="ml-auto inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-sm font-semibold text-secondary hover:bg-surface-2"><Download size={15} />CSV</button>
      </div>
      <div className="overflow-x-auto rounded-card border border-subtle bg-surface-1 shadow-raised">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs text-muted"><tr>
            <th className="px-3 py-2">Task</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Given to</th><th className="px-3 py-2">Reviewer</th>
            <th className="px-3 py-2">Priority</th><th className="px-3 py-2">Due</th><th className="px-3 py-2">Requirement</th></tr></thead>
          <tbody>
            {rows.map((it) => (
              <tr key={it.id} onClick={() => onOpen(it.id)} className="cursor-pointer border-t border-subtle hover:bg-surface-2">
                <td className="px-3 py-2"><b className="text-xs text-brand-700 dark:text-brand-300">{it.code}</b> <span className="font-semibold">{it.title}</span></td>
                <td className="px-3 py-2">{it.status && <StatusChip status={it.status} />}{it.status === "Blocked" && it.blocked_since && <span className="ml-1 text-xs text-red-700">{daysSince(it.blocked_since)} d</span>}</td>
                <td className="px-3 py-2">{it.assignee_name || <span className="text-muted">—</span>}</td>
                <td className="px-3 py-2">{it.reviewer_name || <span className="text-muted">—</span>}</td>
                <td className={`px-3 py-2 font-semibold ${PRIORITY_LOOK[it.priority]}`}>{it.priority}</td>
                <td className={`px-3 py-2 ${isOverdue(it, today) ? "font-bold text-red-700" : ""}`}>{it.due_date || "—"}</td>
                <td className="px-3 py-2 text-xs">{it.requirement_code || "—"}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">No tasks.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ requirements

function RequirementsView({ group, reqs, onOpen, onNew, onNewTask }: {
  group: Group; reqs: Item[]; onOpen: (id: number) => void; onNew: () => void; onNewTask: (rid: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-secondary">Requirements are what the work must meet. Link tasks and test specs to them; Traceability shows what is proven.</p>
        {group.can.requirements && !group.archived && (
          <button type="button" onClick={onNew} className="inline-flex items-center gap-1.5 rounded-control bg-amber-600 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-700"><Plus size={15} />New requirement</button>
        )}
      </div>
      <div className="overflow-x-auto rounded-card border border-subtle bg-surface-1 shadow-raised">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs text-muted"><tr>
            <th className="px-3 py-2">Requirement</th><th className="px-3 py-2">Priority</th><th className="px-3 py-2">Tasks</th><th className="px-3 py-2">Test specs</th><th className="px-3 py-2">Proven?</th><th className="px-3 py-2" /></tr></thead>
          <tbody>
            {reqs.map((r) => (
              <tr key={r.id} className="border-t border-subtle">
                <td className="cursor-pointer px-3 py-2" onClick={() => onOpen(r.id)}><b className="text-xs text-amber-700 dark:text-amber-300">{r.code}</b> <span className="font-semibold hover:underline">{r.title}</span></td>
                <td className={`px-3 py-2 font-semibold ${PRIORITY_LOOK[r.priority]}`}>{r.priority}</td>
                <td className="px-3 py-2">{r.tasks ?? 0}</td>
                <td className="px-3 py-2">{r.specs ?? 0}</td>
                <td className="px-3 py-2">{r.coverage && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COVERAGE_LOOK[r.coverage]}`}>{r.coverage_words}</span>}</td>
                <td className="px-3 py-2 text-right">{group.can.create_task && !group.archived && (
                  <button type="button" onClick={() => onNewTask(r.id)} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">+ Task</button>)}</td>
              </tr>
            ))}
            {reqs.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">No requirements yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ traceability / dashboard / activity

type Trace = { rows: { id: number; code: string; title: string; priority: string; state: string; words: string;
  tasks: { id: number; code: string; title: string; status: Status }[];
  specs: { id: number; code: string; title: string; results: Record<string, number> }[] }[];
  counts: Record<string, number>; total: number; covered_pct: number; tasks_without_requirement: { id: number; code: string; title: string; status: Status }[] };

function useLoad<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { crmGet<T>(url).then((r) => { setData(r.data); setErr(null); }).catch((e) => setErr(errText(e))); }, [url]);
  useEffect(() => { load(); }, [load]);
  return { data, err, load };
}

function TraceView({ gid, onOpen, onOpenSpec }: { gid: number; onOpen: (id: number) => void; onOpenSpec: (id: number) => void }) {
  const { data, err, load } = useLoad<Trace>(`/api/task-groups/${gid}/traceability`);
  if (err) return <ErrorBox error={err} onRetry={load} />;
  if (!data) return <Spinner />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-card border border-subtle bg-surface-1 px-4 py-3">
        <span className="text-2xl font-bold text-primary">{data.covered_pct}%</span><span className="text-sm text-secondary">of {data.total} requirements are proven (tasks done and every test passing)</span>
        <span className="ml-auto flex flex-wrap gap-1.5">{Object.entries(data.counts).filter(([, v]) => v).map(([k, v]) =>
          <span key={k} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COVERAGE_LOOK[k]}`}>{v} {data.rows.find((r) => r.state === k)?.words || k}</span>)}</span>
      </div>
      <div className="overflow-x-auto rounded-card border border-subtle bg-surface-1 shadow-raised">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th className="px-3 py-2">Requirement</th><th className="px-3 py-2">Tasks</th><th className="px-3 py-2">Test specs · results</th><th className="px-3 py-2">State</th></tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="border-t border-subtle align-top">
                <td className="px-3 py-2"><button type="button" onClick={() => onOpen(r.id)} className="text-left"><b className="text-xs text-amber-700 dark:text-amber-300">{r.code}</b> <span className="font-semibold hover:underline">{r.title}</span></button></td>
                <td className="px-3 py-2"><div className="flex flex-col gap-1">{r.tasks.map((t) => (
                  <button key={t.id} type="button" onClick={() => onOpen(t.id)} className="flex items-center gap-1.5 text-left text-xs"><b className="text-brand-700 dark:text-brand-300">{t.code}</b><StatusChip status={t.status} /></button>))}
                  {r.tasks.length === 0 && <span className="text-xs text-muted">None</span>}</div></td>
                <td className="px-3 py-2"><div className="flex flex-col gap-1">{r.specs.map((s) => (
                  <button key={s.id} type="button" onClick={() => onOpenSpec(s.id)} className="flex flex-wrap items-center gap-1 text-left text-xs"><b className="text-purple-700 dark:text-purple-300">{s.code}</b>
                    {RESULTS.filter((k) => s.results[k]).map((k) => <span key={k} className={`rounded-full px-1.5 py-0.5 font-semibold ${RESULT_LOOK[k]}`}>{s.results[k]} {k}</span>)}</button>))}
                  {r.specs.length === 0 && <span className="text-xs text-muted">None</span>}</div></td>
                <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COVERAGE_LOOK[r.state]}`}>{r.words}</span></td>
              </tr>
            ))}
            {data.rows.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted">No requirements yet — add them on the Requirements tab.</td></tr>}
          </tbody>
        </table>
      </div>
      {data.tasks_without_requirement.length > 0 && (
        <p className="text-xs text-muted">{data.tasks_without_requirement.length} task(s) not linked to any requirement: {data.tasks_without_requirement.slice(0, 8).map((t) => t.code).join(", ")}{data.tasks_without_requirement.length > 8 ? "…" : ""}</p>
      )}
    </div>
  );
}

type Dash = { counts: { by_status: Record<string, number>; total: number; open: number; done: number; overdue: number; blocked: number; done_pct: number };
  people: ({ user_id: number | null; name: string; overdue: number } & Record<string, number | string | null>)[];
  blocked: (Item & { blocked_days: number })[]; overdue: Item[]; tests: Record<string, number>; tests_total: number; pass_pct: number | null;
  coverage: { counts: Record<string, number>; total: number; covered_pct: number } };

const SHORT: Record<Status, string> = { "Not Started": "To do", "In Progress": "Doing", Blocked: "Blocked", "Code Review": "Review", Completed: "Done" };

function DashboardView({ gid, name, onOpen }: { gid: number; name: string; onOpen: (id: number) => void }) {
  const { data, err, load } = useLoad<Dash>(`/api/task-groups/${gid}/dashboard`);
  if (err) return <ErrorBox error={err} onRetry={load} />;
  if (!data) return <Spinner />;
  const c = data.counts;
  const tiles = [
    { label: "Tasks", value: c.total, sub: `${c.open} open` }, { label: "Done", value: `${c.done_pct}%`, sub: `${c.done} completed` },
    { label: "Blocked", value: c.blocked, sub: "waiting on something", tone: c.blocked ? "text-red-700" : "" },
    { label: "Overdue", value: c.overdue, sub: "past the due date", tone: c.overdue ? "text-amber-700" : "" },
    { label: "Tests passing", value: data.pass_pct == null ? "—" : `${data.pass_pct}%`, sub: `${data.tests_total} test cases` },
    { label: "Requirements proven", value: `${data.coverage.covered_pct}%`, sub: `of ${data.coverage.total}` },
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-card border border-subtle bg-surface-1 p-3 shadow-raised">
            <p className="text-xs font-semibold text-muted">{t.label}</p><p className={`text-2xl font-bold text-primary ${t.tone || ""}`}>{t.value}</p><p className="text-xs text-secondary">{t.sub}</p>
          </div>
        ))}
      </div>
      <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
        <h3 className="mb-3 text-sm font-bold">Where the work stands — {name}</h3>
        <div className="flex h-6 overflow-hidden rounded-full bg-surface-2">
          {STATUSES.map((s) => c.by_status[s] ? <div key={s} title={`${s}: ${c.by_status[s]}`} className={STATUS_LOOK[s].dot} style={{ width: `${(c.by_status[s] / Math.max(1, c.total)) * 100}%` }} /> : null)}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs">{STATUSES.map((s) => <span key={s} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${STATUS_LOOK[s].dot}`} />{s} · <b>{c.by_status[s] || 0}</b></span>)}</div>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
          <h3 className="mb-3 text-sm font-bold">By person</h3>
          <table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr><th className="py-1">Person</th>{STATUSES.map((s) => <th key={s} className="py-1 text-center">{SHORT[s]}</th>)}<th className="py-1 text-center">Overdue</th></tr></thead>
            <tbody>{data.people.map((p) => (
              <tr key={String(p.user_id)} className="border-t border-subtle"><td className="py-1.5"><span className="flex items-center gap-2">{p.user_id ? <Avatar id={p.user_id} name={p.name} size={22} /> : null}{p.name}</span></td>
                {STATUSES.map((s) => <td key={s} className="py-1.5 text-center">{(p[s] as number) || "·"}</td>)}
                <td className={`py-1.5 text-center ${p.overdue ? "font-bold text-red-700" : ""}`}>{p.overdue || "·"}</td></tr>))}</tbody></table>
        </section>
        <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold"><AlertTriangle size={15} className="text-red-600" aria-hidden />Needs attention</h3>
          <ul className="space-y-2">
            {data.blocked.map((b) => <li key={b.id}><button type="button" onClick={() => onOpen(b.id)} className="w-full rounded-control bg-red-50 px-3 py-2 text-left text-sm hover:bg-red-100 dark:bg-red-950/40">
              <b className="text-red-800 dark:text-red-200">{b.code}</b> blocked {b.blocked_days} day(s) — {b.title}<br /><span className="text-xs text-red-700 dark:text-red-300">{b.blocked_reason}</span></button></li>)}
            {data.overdue.map((o) => <li key={o.id}><button type="button" onClick={() => onOpen(o.id)} className="w-full rounded-control bg-amber-50 px-3 py-2 text-left text-sm hover:bg-amber-100 dark:bg-amber-950/40">
              <b className="text-amber-800 dark:text-amber-200">{o.code}</b> due {o.due_date} — {o.title} · {o.assignee_name || "not given"}</button></li>)}
            {!data.blocked.length && !data.overdue.length && <li className="text-sm text-muted">Nothing blocked or overdue.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ActivityView({ gid, onOpen }: { gid: number; onOpen: (id: number) => void }) {
  const { data, err, load } = useLoad<{ action: string; detail?: string | null; user_name?: string | null; at?: string | null; item_id?: number | null; item_code?: string | null }[]>(`/api/task-groups/${gid}/activity?limit=200`);
  if (err) return <ErrorBox error={err} onRetry={load} />;
  if (!data) return <Spinner />;
  return (
    <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
      <ol className="space-y-2.5">
        {data.map((a, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <ClipboardList size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            <span><b>{a.user_name}</b> {ACTION_WORDS[a.action] || a.action.toLowerCase()}
              {a.item_code && a.item_id && <> <button type="button" onClick={() => onOpen(a.item_id!)} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{a.item_code}</button></>}
              {a.detail ? ` — ${a.detail}` : ""}<br /><span className="text-xs text-muted">{fmtDateTime12(a.at)}</span></span>
          </li>
        ))}
        {data.length === 0 && <li className="text-sm text-muted">Nothing yet.</li>}
      </ol>
    </section>
  );
}
