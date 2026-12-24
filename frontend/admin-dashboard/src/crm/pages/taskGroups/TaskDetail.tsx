/** One task or requirement: status, people, comments, files, test specs, history (21 Dec 2026). */
import { useCallback, useEffect, useRef, useState } from "react";
import { AtSign, Ban, CalendarClock, Clock, FileText, History, Link2, ListTree, MessageSquare, Paperclip, Pencil, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut, crmUpload } from "../../api";
import { ConfirmModal, ErrorBox, Modal, Spinner, inputCls } from "../../components/ui";
import { fileViewHref } from "../FileView";
import { fmtDateTime12 } from "../../../lib/datetime";
import { Avatar, CONTROL, MoveDialog, type Toast } from "./parts";
import {
  ACTION_WORDS, PRIORITIES, PRIORITY_LOOK, RESULT_LOOK, STATUSES, STATUS_LOOK, daysSince, isOverdue, mentionIds, todayIso,
  type Group, type Item, type ItemDetail, type Result, type Status,
} from "./model";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function TaskDetailModal({ group, itemId, tasks, requirements, onClose, onChanged, onOpen, onOpenSpec, toast }: {
  group: Group; itemId: number; tasks: Item[]; requirements: Item[]; onClose: () => void; onChanged: () => void;
  onOpen: (id: number) => void; onOpenSpec: (id: number) => void; toast: Toast;
}) {
  const [it, setIt] = useState<ItemDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState<Status | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const load = useCallback(() => {
    crmGet<ItemDetail>(`/api/task-groups/${group.id}/items/${itemId}`).then((r) => { setIt(r.data); setErr(null); })
      .catch((e) => setErr(errText(e)));
  }, [group.id, itemId]);
  useEffect(() => { load(); }, [load]);
  const changed = (msg?: string) => { if (msg) toast(msg); load(); onChanged(); };
  const save = async (patch: Record<string, unknown>) => {
    try { const r = await crmPut<ItemDetail>(`/api/task-groups/${group.id}/items/${itemId}`, patch); setIt(r.data); onChanged(); toast("Saved."); }
    catch (e) { toast(errText(e), "err"); }
  };
  const isTask = it?.kind === "task";
  const today = todayIso();
  const people = group.members.filter((m) => m.role !== "Viewer");

  const quickMove = async (to: Status) => {
    if (!it) return;
    const needsAsk = to === "Blocked" || to === "Code Review" || (it.status === "Code Review");
    if (needsAsk) { setMoveTo(to); return; }
    try { const r = await crmPost(`/api/task-groups/${group.id}/items/${it.id}/move`, { to }); changed(r.message); }
    catch (e) { toast(errText(e), "err"); }
  };

  return (
    <Modal title={it ? `${it.code} · ${it.title}` : "Task"} xl onClose={onClose}>
      {err && <ErrorBox error={err} onRetry={load} />}
      {!it && !err && <Spinner />}
      {it && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <div>
              <p className="text-xs text-muted">{group.name} ▸ <span className={`font-bold ${isTask ? "text-brand-700 dark:text-brand-300" : "text-amber-700 dark:text-amber-300"}`}>{it.code}</span>
                {!isTask && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-100">Requirement</span>}</p>
              {editing ? (
                <EditBlock it={it} onCancel={() => setEditing(false)} onSave={async (p) => { await save(p); setEditing(false); }} />
              ) : (
                <>
                  <div className="mt-1 flex items-start gap-2">
                    <h2 className="flex-1 text-xl font-bold leading-snug text-primary">{it.title}</h2>
                    {it.can_edit && <button type="button" onClick={() => setEditing(true)} className="rounded-control p-1.5 text-muted hover:bg-surface-2" aria-label="Edit title and description"><Pencil size={16} /></button>}
                  </div>
                  {it.description ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-secondary">{it.description}</p>
                    : it.can_edit && <button type="button" onClick={() => setEditing(true)} className="mt-2 text-sm text-brand-700 hover:underline dark:text-brand-300">+ Add a description</button>}
                </>
              )}
            </div>

            {isTask && it.status && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Status — click to move</p>
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map((s) => {
                    const now = s === it.status;
                    const why = now ? null : it.moves[s];
                    const l = STATUS_LOOK[s];
                    return (
                      <button key={s} type="button" disabled={now || !!why} title={now ? "Current status" : why || l.hint}
                        onClick={() => void quickMove(s)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-inset transition ${now ? `${l.chip} ring-2` : why ? "cursor-not-allowed bg-surface-2 text-muted ring-subtle opacity-60" : `bg-surface-1 ${l.text} ring-subtle hover:bg-surface-2`}`}>
                        <span className={`h-2 w-2 rounded-full ${l.dot}`} />{s}{now && " ✓"}
                      </button>
                    );
                  })}
                </div>
                {it.status === "Blocked" && it.blocked_reason && (
                  <div className="mt-3 flex items-start gap-2 rounded-card bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-100">
                    <Ban size={16} className="mt-0.5 shrink-0" aria-hidden />
                    <span>Blocked{it.blocked_since ? ` for ${daysSince(it.blocked_since)} day(s)` : ""}: {it.blocked_reason}
                      {it.blocked_by_code && <> — waiting on <button type="button" className="font-semibold underline" onClick={() => it.blocked_by_id && onOpen(it.blocked_by_id)}>{it.blocked_by_code}</button></>}</span>
                  </div>
                )}
                {it.review_note && it.status !== "Blocked" && (
                  <p className="mt-3 rounded-card bg-purple-50 px-3 py-2 text-sm text-purple-900 dark:bg-purple-950/40 dark:text-purple-100">Review note: {it.review_note}</p>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {isTask && (
                <Fact label="Given to">
                  {it.can_edit && group.can.assign_others ? (
                    <select value={it.assignee_id ?? ""} onChange={(e) => void save({ assignee_id: e.target.value ? Number(e.target.value) : null })}
                      className={`${CONTROL} w-full`} aria-label="Given to">
                      <option value="">Nobody</option>{people.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
                    </select>
                  ) : <PersonLine id={it.assignee_id} name={it.assignee_name} />}
                </Fact>
              )}
              {isTask && (
                <Fact label="Reviewer">
                  {it.can_edit ? (
                    <select value={it.reviewer_id ?? ""} onChange={(e) => void save({ reviewer_id: e.target.value ? Number(e.target.value) : null })}
                      className={`${CONTROL} w-full`} aria-label="Reviewer">
                      <option value="">Not picked</option>
                      {group.members.filter((m) => ["Owner", "Manager", "Reviewer"].includes(m.role)).map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
                    </select>
                  ) : <PersonLine id={it.reviewer_id} name={it.reviewer_name} />}
                </Fact>
              )}
              <Fact label="Priority">
                {it.can_edit ? (
                  <select value={it.priority} onChange={(e) => void save({ priority: e.target.value })} className={`${CONTROL} w-full`} aria-label="Priority">
                    {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                ) : <span className={`text-sm font-semibold ${PRIORITY_LOOK[it.priority]}`}>{it.priority}</span>}
              </Fact>
              {isTask && (
                <Fact label="Due date">
                  {it.can_edit ? (
                    <input type="date" value={it.due_date || ""} onChange={(e) => void save({ due_date: e.target.value || null })}
                      className={`${CONTROL} w-full ${isOverdue(it, today) ? "!text-red-700" : ""}`} aria-label="Due date" />
                  ) : <span className={`text-sm font-semibold ${isOverdue(it, today) ? "text-red-700" : ""}`}>{it.due_date || "—"}</span>}
                </Fact>
              )}
            </div>
            {isTask && (
              <Fact label="Meets requirement">
                {it.can_edit ? (
                  <select value={it.requirement_id ?? ""} onChange={(e) => void save({ requirement_id: e.target.value ? Number(e.target.value) : null })}
                    className={`${CONTROL} w-full`} aria-label="Meets requirement">
                    <option value="">None</option>{requirements.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.title}</option>)}
                  </select>
                ) : <span className="text-sm">{it.requirement_code || "—"}</span>}
              </Fact>
            )}

            <Comments group={group} it={it} onDone={(m) => changed(m)} toast={toast} />
          </div>

          <aside className="space-y-4">
            <Card icon={Link2} title="Linked to">
              <div className="space-y-1.5 text-sm">
                {it.requirement_code && <LinkRow tag={it.requirement_code} tone="amber" text="the requirement it meets" onClick={() => it.requirement_id && onOpen(it.requirement_id)} />}
                {it.blocked_by_code && <LinkRow tag={it.blocked_by_code} tone="red" text="waiting on this task" onClick={() => it.blocked_by_id && onOpen(it.blocked_by_id)} />}
                {it.blocks.map((b) => <LinkRow key={b.id} tag={b.code} tone="slate" text={`blocks: ${b.title}`} onClick={() => onOpen(b.id)} />)}
                {(it.tasks || []).map((t) => <LinkRow key={t.id} tag={t.code} tone="blue" text={`${t.title} · ${t.status}`} onClick={() => onOpen(t.id)} />)}
                {!it.requirement_code && !it.blocked_by_code && !it.blocks.length && !(it.tasks || []).length && <p className="text-muted">Nothing linked yet.</p>}
              </div>
            </Card>
            <Card icon={FileText} title={`Test specifications · ${it.specs.length}`}>
              {it.specs.length === 0 ? <p className="text-sm text-muted">None linked. Add one on the Test specs tab.</p> : (
                <div className="space-y-2">
                  {it.specs.map((s) => (
                    <button key={s.id} type="button" onClick={() => onOpenSpec(s.id)} className="block w-full rounded-control border border-subtle px-3 py-2 text-left hover:bg-surface-2">
                      <span className="text-xs font-bold text-purple-700 dark:text-purple-300">{s.code} · v{s.version}</span>
                      <span className="block truncate text-sm font-semibold">{s.title}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {(Object.keys(s.results) as Result[]).filter((k) => s.results[k]).map((k) =>
                          <span key={k} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${RESULT_LOOK[k]}`}>{s.results[k]} {k}</span>)}
                        {!s.cases && <span className="text-xs text-muted">No test cases yet</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>
            <Card icon={History} title="History">
              <ol className="max-h-64 space-y-2 overflow-auto text-xs leading-5 text-secondary">
                {it.activity.map((a, i) => (
                  <li key={i}><span className="text-muted">{fmtDateTime12(a.at)}</span><br />
                    <b className="text-primary">{a.user_name}</b> {ACTION_WORDS[a.action] || a.action.toLowerCase()} {a.detail ? `— ${a.detail}` : ""}</li>
                ))}
              </ol>
            </Card>
            <p className="flex items-center gap-1.5 text-xs text-muted"><Clock size={13} aria-hidden /> Made by {it.created_by_name || "—"} · {fmtDateTime12(it.created_at)}</p>
            {it.can_delete && (
              <button type="button" onClick={() => setConfirmDel(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline dark:text-red-300">
                <Trash2 size={15} /> Delete {it.code}
              </button>
            )}
          </aside>
        </div>
      )}
      {it && moveTo && (
        <MoveDialog group={group} item={it as unknown as Item} to={moveTo} tasks={tasks} onClose={() => setMoveTo(null)}
          onDone={(m) => { setMoveTo(null); changed(m); }} />
      )}
      {it && confirmDel && (
        <ConfirmModal title={`Delete ${it.code}?`} message={`“${it.title}” and its comments go. This cannot be undone.`}
          confirmLabel="Delete" danger onClose={() => setConfirmDel(false)}
          onConfirm={async () => {
            try { await crmDelete(`/api/task-groups/${group.id}/items/${it.id}`); toast(`${it.code} deleted.`); onChanged(); onClose(); }
            catch (e) { toast(errText(e), "err"); setConfirmDel(false); }
          }} />
      )}
    </Modal>
  );
}

function EditBlock({ it, onCancel, onSave }: { it: ItemDetail; onCancel: () => void; onSave: (p: Record<string, unknown>) => Promise<void> }) {
  const [title, setTitle] = useState(it.title);
  const [description, setDescription] = useState(it.description || "");
  return (
    <div className="mt-2 space-y-2">
      <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} aria-label="Title" />
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} className={`${inputCls} !min-h-[110px]`} aria-label="Description" />
      <div className="flex gap-2">
        <button type="button" onClick={() => void onSave({ title, description })} disabled={title.trim().length < 3}
          className="rounded-control bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Save</button>
        <button type="button" onClick={onCancel} className="rounded-control px-3 py-1.5 text-sm font-semibold text-secondary hover:bg-surface-2">Cancel</button>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 rounded-card bg-surface-2 px-3 py-2"><p className="mb-1 text-[11px] font-semibold text-muted">{label}</p>{children}</div>;
}

function PersonLine({ id, name }: { id?: number | null; name?: string | null }) {
  if (!id) return <span className="text-sm text-muted">—</span>;
  return <span className="flex items-center gap-2 text-sm font-semibold"><Avatar id={id} name={name} size={22} />{name}</span>;
}

function Card({ icon: Icon, title, children }: { icon: typeof Link2; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-subtle bg-surface-1 p-3 shadow-raised">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-primary"><Icon size={15} className="text-muted" aria-hidden />{title}</h3>
      {children}
    </section>
  );
}

const LINK_TONE: Record<string, string> = {
  amber: "text-amber-700 dark:text-amber-300", red: "text-red-700 dark:text-red-300", slate: "text-slate-700 dark:text-slate-300", blue: "text-blue-700 dark:text-blue-300",
};
function LinkRow({ tag, tone, text, onClick }: { tag: string; tone: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-control border border-subtle px-2.5 py-1.5 text-left hover:bg-surface-2">
      <b className={`shrink-0 text-xs ${LINK_TONE[tone]}`}>{tag}</b><span className="truncate">{text}</span>
    </button>
  );
}

function Comments({ group, it, onDone, toast }: { group: Group; it: ItemDetail; onDone: (m: string) => void; toast: Toast }) {
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<{ url: string; name: string; size?: number | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const canWrite = group.can.comment;
  const others = group.members.filter((m) => m.user_id !== group.me).map((m) => ({ id: m.user_id, name: m.name }));
  const send = async () => {
    setBusy(true);
    try {
      await crmPost(`/api/task-groups/${group.id}/items/${it.id}/comments`, { body, mentions: mentionIds(body, others), files });
      setBody(""); setFiles([]); onDone("Comment added.");
    } catch (e) { toast(errText(e), "err"); } finally { setBusy(false); }
  };
  const upload = async (f: File) => {
    try {
      const r = await crmUpload<{ url: string; name: string; size: number }>(`/api/task-groups/${group.id}/files`, f);
      setFiles((xs) => [...xs, r.data]);
    } catch (e) { toast(errText(e), "err"); }
  };
  const del = async (id: number) => {
    try { await crmDelete(`/api/task-groups/${group.id}/comments/${id}`); onDone("Comment deleted."); } catch (e) { toast(errText(e), "err"); }
  };
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-primary"><MessageSquare size={15} className="text-muted" aria-hidden />Comments · {it.comments.length}</h3>
      <ol className="space-y-3">
        {it.comments.map((c) => (
          <li key={c.id} className="flex gap-2.5">
            <Avatar id={c.user_id} name={c.user_name} size={30} />
            <div className="min-w-0 flex-1 rounded-card bg-surface-2 px-3 py-2">
              <p className="text-xs"><b className="text-primary">{c.user_name}</b> <span className="text-muted">· {fmtDateTime12(c.created_at)}</span>
                {(c.user_id === group.me || group.can.edit_any_task) && (
                  <button type="button" onClick={() => void del(c.id)} className="float-right text-muted hover:text-danger" aria-label="Delete comment"><X size={13} /></button>
                )}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-primary">{highlight(c.body)}</p>
              {c.files.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.files.map((f) => (
                    <a key={f.url} href={fileViewHref(f.url, f.name) || "#"} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-control border border-subtle bg-surface-1 px-2 py-1 text-xs font-semibold hover:bg-surface-2">
                      <Paperclip size={12} aria-hidden />{f.name}{f.size ? ` · ${(f.size / 1024 / 1024).toFixed(1)} MB` : ""}</a>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
        {it.comments.length === 0 && <li className="text-sm text-muted">No comments yet.</li>}
      </ol>
      {canWrite && (
        <div className="mt-3 rounded-card border border-subtle bg-surface-1 p-2">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && (body.trim() || files.length)) void send(); }}
            placeholder="Write a comment — type @name to tell someone, attach logs or documents" aria-label="Write a comment"
            className="w-full resize-y bg-transparent px-2 py-1 text-sm text-primary outline-none placeholder:text-muted" />
          {files.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-2 pb-2">
              {files.map((f) => <span key={f.url} className="inline-flex items-center gap-1 rounded-control bg-surface-2 px-2 py-1 text-xs">
                <Paperclip size={12} />{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((xs) => xs.filter((x) => x.url !== f.url))}><X size={12} /></button></span>)}
            </div>
          )}
          <div className="flex items-center gap-1 border-t border-subtle px-1 pt-2">
            <div className="relative">
              <button type="button" onClick={() => setPicking((v) => !v)} className="rounded-control p-1.5 text-muted hover:bg-surface-2" aria-label="Mention someone"><AtSign size={16} /></button>
              {picking && (
                <div className="absolute bottom-9 left-0 z-20 max-h-56 w-56 overflow-auto rounded-card border border-subtle bg-surface-1 py-1 shadow-overlay">
                  {others.map((p) => (
                    <button key={p.id} type="button" onClick={() => { setBody((b) => `${b}${b && !b.endsWith(" ") ? " " : ""}@${p.name.split(" ")[0]} `); setPicking(false); }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-surface-2"><Avatar id={p.id} name={p.name} size={22} />{p.name}</button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={() => fileRef.current?.click()} className="rounded-control p-1.5 text-muted hover:bg-surface-2" aria-label="Attach a file"><Paperclip size={16} /></button>
            <input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
            <span className="ml-auto text-[11px] text-muted">Ctrl+Enter</span>
            <button type="button" disabled={busy || (!body.trim() && !files.length)} onClick={() => void send()}
              className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              <Send size={14} /> Comment</button>
          </div>
        </div>
      )}
    </section>
  );
}

function highlight(text: string) {
  const parts = text.split(/(@[A-Za-z][\w.-]*)/g);
  return parts.map((p, i) => (p.startsWith("@") ? <span key={i} className="font-semibold text-brand-700 dark:text-brand-300">{p}</span> : p));
}

export const ItemIcon = { task: ListTree, requirement: ShieldCheck, due: CalendarClock };
