/** Task groups — shared pieces and the dialogs (21 Dec 2026). */
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Ban, CheckCircle2, Eye, Plus, Search, ShieldCheck, Trash2, UserPlus, Users, UsersRound, X,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../../api";
import { crmNavigate } from "../../router";
import { Modal, inputCls } from "../../components/ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox, WhatHappens } from "../../components/dialogKit";
import {
  PRIORITIES, ROLES, ROLE_LOOK, STATUS_LOOK, avatarColor, initialsOf, moveNeeds, moveProblem,
  type Group, type Item, type Member, type Role, type Status,
} from "./model";

export type Toast = (m: string, k?: "ok" | "err") => void;
/** WhatHappens lines from plain strings. */
export const said = (xs: string[]) => xs.map((text) => ({ icon: ArrowRight, text }));
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const CONTROL = "input-recessed min-h-[38px] rounded-control px-3 py-1.5 text-sm text-primary placeholder:text-muted";

export function Avatar({ id, name, size = 28 }: { id?: number | null; name?: string | null; size?: number }) {
  return (
    <span title={name || ""} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-2 ring-white dark:ring-slate-900 ${avatarColor(id)}`}>
      {initialsOf(name)}
    </span>
  );
}

export function AvatarStack({ people, max = 4, size = 28 }: { people: { user_id: number; name: string }[]; max?: number; size?: number }) {
  const shown = people.slice(0, max);
  return (
    <span className="inline-flex items-center">
      {shown.map((p, i) => <span key={p.user_id} className={i ? "-ml-2" : ""}><Avatar id={p.user_id} name={p.name} size={size} /></span>)}
      {people.length > max && (
        <span style={{ width: size, height: size }} className="-ml-2 inline-flex items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700 ring-2 ring-white dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-900">
          +{people.length - max}
        </span>
      )}
    </span>
  );
}

export function StatusChip({ status }: { status: Status }) {
  const l = STATUS_LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${l.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${l.dot}`} />{status}
    </span>
  );
}

export function RoleChip({ value }: { value: Role }) {
  return <span title={ROLE_LOOK[value]?.hint} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ROLE_LOOK[value]?.chip}`}>{value}</span>;
}

type Person = { id: number; name: string; email?: string | null; designation?: string | null };

/** Search active logins to add (`/api/task-groups/people`). */
export function PersonSearch({ exclude, onPick, placeholder = "Search people by name or email" }: {
  exclude: Set<number>; onPick: (p: Person) => void; placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Person[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      crmGet<Person[]>(`/api/task-groups/people?q=${encodeURIComponent(q)}`)
        .then((r) => { if (alive) setRows(r.data || []); }).catch(() => { if (alive) setRows([]); });
    }, 250);
    return () => { alive = false; window.clearTimeout(t); };
  }, [q]);
  const shown = rows.filter((p) => !exclude.has(p.id)).slice(0, 8);
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)} placeholder={placeholder}
        className={`${inputCls} !pl-9`} aria-label="Find a person to add" />
      {open && shown.length > 0 && (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-card border border-subtle bg-surface-1 py-1 shadow-overlay">
          {shown.map((p) => (
            <button key={p.id} type="button" onMouseDown={(e) => e.preventDefault()}
              onClick={() => { onPick(p); setQ(""); }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-2">
              <Avatar id={p.id} name={p.name} size={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-primary">{p.name}</span>
                <span className="block truncate text-xs text-muted">{[p.designation, p.email].filter(Boolean).join(" · ")}</span>
              </span>
              <Plus size={15} className="text-brand-600" aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RoleSelect({ value, onChange, allowOwner, label }: { value: Role; onChange: (r: Role) => void; allowOwner: boolean; label: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Role)} aria-label={label}
      className={`${CONTROL} !min-h-[32px] !py-1 text-xs font-semibold`}>
      {ROLES.filter((r) => allowOwner || r !== "Owner" || value === "Owner").map((r) => <option key={r} value={r}>{r}</option>)}
    </select>
  );
}

export function RoleLegend() {
  return (
    <div className="grid gap-2">
      {ROLES.map((r) => (
        <div key={r} className="flex items-start gap-2 rounded-control bg-surface-2 px-3 py-2">
          <RoleChip value={r} /><span className="text-xs leading-5 text-secondary">{ROLE_LOOK[r].hint}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ create a group

type Draft = { user_id: number; name: string; designation?: string | null; role: Role };

export function CreateGroupDialog({ meName, onClose, onDone }: { meName: string; onClose: () => void; onDone: (id: number) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [projects, setProjects] = useState<{ id: number; name: string }[]>([]);
  const [people, setPeople] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    crmGet<{ id: number; name: string }[]>("/api/task-groups/projects").then((r) => setProjects(r.data || [])).catch(() => setProjects([]));
  }, []);
  const missing = name.trim().length < 3 ? "a group name (3+ characters)" : "";
  const save = async () => {
    if (missing) return;
    setBusy(true); setErr(null);
    try {
      const r = await crmPost<{ id: number }>("/api/task-groups", {
        name: name.trim(), description, project_id: projectId ? Number(projectId) : null,
        members: people.map((p) => ({ user_id: p.user_id, role: p.role })),
      });
      onDone(r.data.id);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title="New task group" xl onClose={onClose} dirty={!!name || people.length > 0}
      hero={<DialogHero tone="brand" icon={UsersRound} eyebrow="New task group" title="Create a group for your team"
        subtitle={`You (${meName}) become its Owner. Only the people you add will see it.`}
        flow={{ steps: ["Name it", "Add people", "They are told", "Add tasks"], current: 0 }} />}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <DialogSection n={1} title="The group" done={!missing}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-secondary">Group name *
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} className={`${inputCls} mt-1`}
                  placeholder="e.g. Bluetooth stack — Harman" /></label>
              <label className="block text-xs font-semibold text-secondary">Project (optional)
                <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`${inputCls} mt-1`}>
                  <option value="">No project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select></label>
            </div>
            <label className="mt-3 block text-xs font-semibold text-secondary">What this group is for (optional)
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
                className={`${inputCls} mt-1 !min-h-[60px]`} placeholder="Scope, goals, links…" /></label>
          </DialogSection>
          <DialogSection n={2} title={`People in this group · ${people.length + 1}`} done={people.length > 0}
            hint="Teammates, managers and reviewers. You can add more later.">
            <PersonSearch exclude={new Set(people.map((p) => p.user_id))}
              onPick={(p) => setPeople((xs) => [...xs, { user_id: p.id, name: p.name, designation: p.designation, role: "Member" }])} />
            <ul className="mt-3 divide-y divide-subtle overflow-hidden rounded-card border border-subtle">
              <li className="flex items-center gap-3 bg-surface-2 px-3 py-2">
                <Avatar id={0} name={meName} /><span className="flex-1 text-sm font-semibold">{meName} <span className="text-xs font-normal text-muted">· you</span></span>
                <RoleChip value="Owner" />
              </li>
              {people.map((p) => (
                <li key={p.user_id} className="flex items-center gap-3 px-3 py-2">
                  <Avatar id={p.user_id} name={p.name} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span>
                    {p.designation && <span className="block truncate text-xs text-muted">{p.designation}</span>}</span>
                  <RoleSelect value={p.role} allowOwner label={`Role of ${p.name}`}
                    onChange={(r) => setPeople((xs) => xs.map((x) => (x.user_id === p.user_id ? { ...x, role: r } : x)))} />
                  <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPeople((xs) => xs.filter((x) => x.user_id !== p.user_id))}
                    className="rounded-control p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><X size={15} /></button>
                </li>
              ))}
            </ul>
          </DialogSection>
        </div>
        <aside className="space-y-3">
          <div className="rounded-card border border-subtle bg-surface-2 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">What each role can do</p>
            <div className="space-y-1.5">{ROLES.map((r) => (
              <div key={r} className="text-xs leading-5 text-secondary"><RoleChip value={r} /> {ROLE_LOOK[r].hint}</div>
            ))}</div>
          </div>
          <WhatHappens items={said(["Each person gets a bell and an email: “You were added to this group”.",
            "The group appears under Task groups in their sidebar.", "Nobody outside the group can see it."])} />
        </aside>
      </div>
      <DialogFailure message={err} />
      <DialogActions tone="brand" icon={CheckCircle2} label="Create group" busy={busy} disabled={!!missing}
        hint={missing ? `Still needed: ${missing}` : `${people.length + 1} people · Ctrl+Enter`} onCancel={onClose} onConfirm={save} />
    </Modal>
  );
}

// ------------------------------------------------------------------ people

export function PeopleDialog({ group, onClose, onChanged, toast }: { group: Group; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const can = group.can.manage_people;
  const owner = group.my_role === "Owner" || group.my_role === "Admin";
  const [adding, setAdding] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<{ message?: string }>) => {
    setBusy(true); setErr(null);
    try { const r = await fn(); toast(r.message || "Saved."); onChanged(); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const addNow = () => run(async () => {
    const r = await crmPost(`/api/task-groups/${group.id}/members`, { members: adding.map((p) => ({ user_id: p.user_id, role: p.role })) });
    setAdding([]);
    return r;
  });
  const exclude = new Set([...group.members.map((m) => m.user_id), ...adding.map((a) => a.user_id)]);
  return (
    <Modal title="People in this group" xl onClose={onClose}
      hero={<DialogHero tone="indigo" icon={Users} eyebrow={group.name} title={`People in this group · ${group.members.length}`}
        subtitle={can ? "Add people, change a role, or remove someone. Everyone added is told." : "Only the Owner or a Manager can change people."} />}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {can && (
            <DialogSection n={1} title="Add people" hint="They get a bell and an email.">
              <PersonSearch exclude={exclude}
                onPick={(p) => setAdding((xs) => [...xs, { user_id: p.id, name: p.name, designation: p.designation, role: "Member" }])} />
              {adding.length > 0 && (
                <div className="mt-3 space-y-2">
                  {adding.map((p) => (
                    <div key={p.user_id} className="flex items-center gap-3 rounded-control bg-surface-2 px-3 py-2">
                      <Avatar id={p.user_id} name={p.name} />
                      <span className="flex-1 text-sm font-semibold">{p.name}</span>
                      <RoleSelect value={p.role} allowOwner={owner} label={`Role of ${p.name}`}
                        onChange={(r) => setAdding((xs) => xs.map((x) => (x.user_id === p.user_id ? { ...x, role: r } : x)))} />
                      <button type="button" aria-label={`Do not add ${p.name}`} onClick={() => setAdding((xs) => xs.filter((x) => x.user_id !== p.user_id))}
                        className="rounded-control p-1.5 text-muted hover:text-danger"><X size={15} /></button>
                    </div>
                  ))}
                  <button type="button" disabled={busy} onClick={() => void addNow()}
                    className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                    <UserPlus size={15} /> Add {adding.length} {adding.length === 1 ? "person" : "people"}
                  </button>
                </div>
              )}
            </DialogSection>
          )}
          <DialogSection n={can ? 2 : 1} title="In the group">
            <ul className="divide-y divide-subtle overflow-hidden rounded-card border border-subtle">
              {group.members.map((m: Member) => {
                const me = m.user_id === group.me;
                const lockOwner = m.role === "Owner" && !owner;
                return (
                  <li key={m.user_id} className="flex items-center gap-3 px-3 py-2.5">
                    <Avatar id={m.user_id} name={m.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{m.name}{me && <span className="font-normal text-muted"> · you</span>}</span>
                      <span className="block truncate text-xs text-muted">{[m.designation, m.added_by_name ? `added by ${m.added_by_name}` : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    {can && !lockOwner ? (
                      <RoleSelect value={m.role} allowOwner={owner} label={`Role of ${m.name}`}
                        onChange={(r) => void run(() => crmPut(`/api/task-groups/${group.id}/members/${m.user_id}`, { role: r }))} />
                    ) : <RoleChip value={m.role} />}
                    {(can && !lockOwner) || me ? (
                      <button type="button" disabled={busy} title={me ? "Leave the group" : `Remove ${m.name}`}
                        aria-label={me ? "Leave the group" : `Remove ${m.name}`}
                        onClick={() => void run(async () => {
                          const r = await crmDelete(`/api/task-groups/${group.id}/members/${m.user_id}`);
                          if (me) { onClose(); crmNavigate("task-groups"); }
                          return r;
                        })}
                        className="rounded-control p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 size={15} /></button>
                    ) : <span className="w-[27px]" />}
                  </li>
                );
              })}
            </ul>
          </DialogSection>
          <DialogFailure message={err} />
        </div>
        <aside><p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Roles</p><RoleLegend /></aside>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ new task / requirement

export function NewItemDialog({ group, kind, requirements, preset, onClose, onDone }: {
  group: Group; kind: "task" | "requirement"; requirements: Item[]; preset?: { status?: Status; requirement_id?: number | null };
  onClose: () => void; onDone: (it: Item) => void;
}) {
  const isTask = kind === "task";
  const canAssign = group.can.assign_others;
  const [f, setF] = useState({
    title: "", description: "", priority: "Medium", due_date: "", estimate_hours: "",
    assignee_id: canAssign ? "" : String(group.me), reviewer_id: "",
    requirement_id: preset?.requirement_id ? String(preset.requirement_id) : "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const missing = f.title.trim().length < 3 ? "a title (3+ characters)" : "";
  const reviewers = group.members.filter((m) => m.role !== "Viewer");
  const save = async () => {
    if (missing) return;
    setBusy(true); setErr(null);
    try {
      const r = await crmPost<Item>(`/api/task-groups/${group.id}/items`, {
        kind, title: f.title.trim(), description: f.description, priority: f.priority, due_date: f.due_date || null,
        estimate_hours: f.estimate_hours ? Number(f.estimate_hours) : null,
        assignee_id: isTask && f.assignee_id ? Number(f.assignee_id) : null,
        reviewer_id: isTask && f.reviewer_id ? Number(f.reviewer_id) : null,
        requirement_id: isTask && f.requirement_id ? Number(f.requirement_id) : null,
      });
      onDone(r.data);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title={isTask ? "New task" : "New requirement"} xl onClose={onClose} dirty={!!f.title}
      hero={<DialogHero tone={isTask ? "brand" : "amber"} icon={isTask ? Plus : ShieldCheck} eyebrow={group.name}
        title={isTask ? "Add a task" : "Add a requirement"}
        subtitle={isTask ? "It starts as Not Started. The person you give it to is told." : "Requirements are what the work must meet — tasks and test specs link to them."} />}>
      <div className="space-y-4">
        <DialogSection n={1} title="What" done={!missing}>
          <input value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={240} className={inputCls}
            placeholder={isTask ? "e.g. Pairing fails when a second phone connects" : "e.g. Support 2 paired phones at once"} aria-label="Title" />
          <textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={4}
            className={`${inputCls} mt-3 !min-h-[96px]`} placeholder="Details, steps, acceptance criteria…" aria-label="Description" />
        </DialogSection>
        <DialogSection n={2} title={isTask ? "Who and when" : "Priority"}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isTask && (
              <label className="block text-xs font-semibold text-secondary">Give it to
                <select value={f.assignee_id} onChange={(e) => set("assignee_id", e.target.value)} className={`${inputCls} mt-1`} disabled={!canAssign}>
                  {canAssign && <option value="">Nobody yet</option>}
                  {(canAssign ? reviewers : reviewers.filter((m) => m.user_id === group.me)).map((m) =>
                    <option key={m.user_id} value={m.user_id}>{m.name}{m.user_id === group.me ? " (me)" : ""}</option>)}
                </select></label>
            )}
            {isTask && (
              <label className="block text-xs font-semibold text-secondary">Reviewer
                <select value={f.reviewer_id} onChange={(e) => set("reviewer_id", e.target.value)} className={`${inputCls} mt-1`}>
                  <option value="">Pick at Code Review</option>
                  {reviewers.filter((m) => m.role !== "Member" || m.user_id === group.me).map((m) =>
                    <option key={m.user_id} value={m.user_id}>{m.name} · {m.role}</option>)}
                </select></label>
            )}
            <label className="block text-xs font-semibold text-secondary">Priority
              <select value={f.priority} onChange={(e) => set("priority", e.target.value)} className={`${inputCls} mt-1`}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select></label>
            {isTask && (
              <label className="block text-xs font-semibold text-secondary">Due date
                <input type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} className={`${inputCls} mt-1`} /></label>
            )}
          </div>
          {isTask && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-secondary">Meets requirement (optional)
                <select value={f.requirement_id} onChange={(e) => set("requirement_id", e.target.value)} className={`${inputCls} mt-1`}>
                  <option value="">None</option>
                  {requirements.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.title}</option>)}
                </select></label>
              <label className="block text-xs font-semibold text-secondary">Estimate (hours, optional)
                <input type="number" min={0} step={0.5} value={f.estimate_hours} onChange={(e) => set("estimate_hours", e.target.value)} className={`${inputCls} mt-1`} /></label>
            </div>
          )}
          {isTask && !canAssign && <p className="mt-2 text-xs text-muted">As a Member you add tasks for yourself.</p>}
        </DialogSection>
      </div>
      <DialogFailure message={err} />
      <DialogActions tone={isTask ? "brand" : "amber"} icon={Plus} label={isTask ? "Add task" : "Add requirement"} busy={busy}
        disabled={!!missing} hint={missing ? `Still needed: ${missing}` : "Ctrl+Enter"} onCancel={onClose} onConfirm={save} />
    </Modal>
  );
}

// ------------------------------------------------------------------ move dialog

export function MoveDialog({ group, item, to, tasks, onClose, onDone }: {
  group: Group; item: Item; to: Status; tasks: Item[]; onClose: () => void; onDone: (msg: string) => void;
}) {
  const need = moveNeeds(item, to, group.me);
  const [reason, setReason] = useState("");
  const [reviewer, setReviewer] = useState(item.reviewer_id ? String(item.reviewer_id) : "");
  const [blockedBy, setBlockedBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const reviewers = group.members.filter((m) => ["Owner", "Manager", "Reviewer"].includes(m.role) && m.user_id !== item.assignee_id);
  const problem = moveProblem(group.my_role, group.me, item, to, { reason, reviewerId: reviewer ? Number(reviewer) : null });
  const tone = to === "Blocked" ? "rose" : to === "Code Review" ? "purple" : to === "Completed" ? "emerald" : "brand";
  const save = async () => {
    if (problem) return;
    setBusy(true); setErr(null);
    try {
      const r = await crmPost(`/api/task-groups/${group.id}/items/${item.id}/move`, {
        to, reason, reviewer_id: reviewer ? Number(reviewer) : null, blocked_by_id: blockedBy ? Number(blockedBy) : null,
      });
      onDone(r.message || `Moved to ${to}.`);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const title = need === "send_back" ? "Send it back" : to === "Completed" ? "Approve and complete" : `Move to ${to}`;
  return (
    <Modal title={title} medium onClose={onClose}
      hero={<DialogHero tone={tone} icon={to === "Blocked" ? Ban : to === "Completed" ? CheckCircle2 : to === "Code Review" ? Eye : ArrowRight}
        eyebrow={`${item.code} · ${group.name}`} title={title} subtitle={item.title}
        flow={{ steps: [item.status || "", to], current: 1 }} />}>
      <div className="space-y-4">
        {need === "reason" && (
          <>
            <ReasonBox id="tg-block" label="Why is it blocked?" value={reason} onChange={setReason} required min={5} tone="rose"
              picks={["Waiting for customer logs", "Waiting for hardware / bench", "Needs access", "Depends on another task", "Waiting for a decision"]} />
            <label className="block text-xs font-semibold text-secondary">Waiting on another task (optional)
              <select value={blockedBy} onChange={(e) => setBlockedBy(e.target.value)} className={`${inputCls} mt-1`}>
                <option value="">None</option>
                {tasks.filter((t) => t.id !== item.id && t.status !== "Completed").map((t) => <option key={t.id} value={t.id}>{t.code} · {t.title}</option>)}
              </select></label>
          </>
        )}
        {need === "reviewer" && (
          <label className="block text-xs font-semibold text-secondary">Who reviews it? *
            <select value={reviewer} onChange={(e) => setReviewer(e.target.value)} className={`${inputCls} mt-1`}>
              <option value="">Pick a reviewer</option>
              {reviewers.map((m) => <option key={m.user_id} value={m.user_id}>{m.name} · {m.role}</option>)}
            </select>
            {reviewers.length === 0 && <span className="mt-1 block text-xs text-danger">Nobody in the group can review — ask the Owner to make someone a Reviewer.</span>}
          </label>
        )}
        {need === "send_back" && (
          <ReasonBox id="tg-back" label="What should change?" value={reason} onChange={setReason} required min={5} tone="amber"
            picks={["Please add unit tests", "Fix the review comments", "Edge case missing", "Update the test spec"]} />
        )}
        {need === "complete_note" && (
          <ReasonBox id="tg-done" label="Review note (optional)" value={reason} onChange={setReason} tone="emerald"
            picks={["Looks good", "Approved — tested on the bench", "Approved with minor comments"]} />
        )}
        <WhatHappens tone={tone} items={said(
          to === "Blocked" ? ["The Owner and Managers are told, with your reason.", "If it stays blocked for 2 days they are reminded."]
            : to === "Code Review" ? ["The reviewer gets a bell and an email.", "Only the reviewer (or Owner / Manager) can complete it."]
              : to === "Completed" ? ["The person on the task is told it is approved."]
                : need === "send_back" ? ["The person on the task is told what to change."] : ["Everyone in the group sees the change on the board."])} />
      </div>
      <DialogFailure message={err} />
      <DialogActions tone={tone} label={title} busy={busy} disabled={!!problem} hint={problem || "Ctrl+Enter"} onCancel={onClose} onConfirm={save} />
    </Modal>
  );
}

export function useMembersById(group: Group | null) {
  return useMemo(() => new Map((group?.members || []).map((m) => [m.user_id, m])), [group]);
}
