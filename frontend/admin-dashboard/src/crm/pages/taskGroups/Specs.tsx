/** Test specifications — the document (every version kept), its test cases and their runs (21 Dec 2026). */
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, FlaskConical, Plus, Trash2, Upload, XCircle } from "lucide-react";
import { crmDelete, crmGet, crmPost, crmUpload } from "../../api";
import { ConfirmModal, ErrorBox, Modal, Spinner, inputCls } from "../../components/ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection } from "../../components/dialogKit";
import { fileViewHref } from "../FileView";
import { fmtDateTime12 } from "../../../lib/datetime";
import { RESULT_LOOK, RESULTS, type Case, type Group, type Item, type Result, type SpecBrief, type SpecDetail } from "./model";
import type { Toast } from "./parts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function SpecsTab({ group, specs, onNew, onOpen }: { group: Group; specs: SpecBrief[]; onNew: () => void; onOpen: (id: number) => void }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-secondary">A test specification is a document (every upload kept as a version) and the test cases run against it.</p>
        {group.can.specs && !group.archived && (
          <button type="button" onClick={onNew} className="inline-flex items-center gap-1.5 rounded-control bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-800">
            <Plus size={15} /> New test spec</button>
        )}
      </div>
      {specs.length === 0 ? (
        <div className="rounded-card border border-dashed border-subtle p-8 text-center text-sm text-muted">No test specifications yet.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {specs.map((s) => {
            const ran = s.results.Pass + s.results.Fail + s.results.Blocked;
            return (
              <button key={s.id} type="button" onClick={() => onOpen(s.id)}
                className="rounded-card border border-subtle bg-surface-1 p-4 text-left shadow-raised transition hover:-translate-y-0.5 hover:shadow-overlay">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">{s.code}</span>
                  <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-800 dark:bg-purple-900/40 dark:text-purple-100">v{s.version}</span>
                </div>
                <p className="mt-1 font-semibold text-primary">{s.title}</p>
                <p className="mt-1 text-xs text-muted">{[s.requirement_code && `Meets ${s.requirement_code}`, s.task_code && `Task ${s.task_code}`].filter(Boolean).join(" · ") || "Not linked yet"}</p>
                {s.file && <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-secondary"><FileText size={13} aria-hidden />{s.file.name}</p>}
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
                  {s.cases > 0 && (
                    <div className="flex h-full">
                      <span className="bg-emerald-500" style={{ width: `${(s.results.Pass / s.cases) * 100}%` }} />
                      <span className="bg-red-500" style={{ width: `${(s.results.Fail / s.cases) * 100}%` }} />
                      <span className="bg-amber-500" style={{ width: `${(s.results.Blocked / s.cases) * 100}%` }} />
                    </div>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-secondary">{s.cases ? `${s.results.Pass} of ${s.cases} pass · ${s.cases - ran} not run` : "No test cases yet"}</p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function NewSpecDialog({ group, requirements, tasks, onClose, onDone }: {
  group: Group; requirements: Item[]; tasks: Item[]; onClose: () => void; onDone: (id: number) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [req, setReq] = useState("");
  const [task, setTask] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const missing = title.trim().length < 3 ? "a title" : "";
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await crmPost<SpecDetail>(`/api/task-groups/${group.id}/specs`, {
        title: title.trim(), description, requirement_id: req ? Number(req) : null, task_id: task ? Number(task) : null });
      onDone(r.data.id);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title="New test specification" medium onClose={onClose} dirty={!!title}
      hero={<DialogHero tone="purple" icon={FlaskConical} eyebrow={group.name} title="New test specification"
        subtitle="Link it to the requirement it proves. Upload the document and add test cases next." />}>
      <div className="space-y-4">
        <DialogSection n={1} title="What it tests" done={!missing}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="e.g. Multi-phone pairing" aria-label="Title" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={`${inputCls} mt-3 !min-h-[72px]`}
            placeholder="Scope, setup, test environment…" aria-label="Description" />
        </DialogSection>
        <DialogSection n={2} title="Linked to (optional)">
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={req} onChange={(e) => setReq(e.target.value)} className={inputCls} aria-label="Requirement">
              <option value="">No requirement</option>{requirements.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.title}</option>)}
            </select>
            <select value={task} onChange={(e) => setTask(e.target.value)} className={inputCls} aria-label="Task">
              <option value="">No task</option>{tasks.map((t) => <option key={t.id} value={t.id}>{t.code} · {t.title}</option>)}
            </select>
          </div>
        </DialogSection>
      </div>
      <DialogFailure message={err} />
      <DialogActions tone="purple" icon={Plus} label="Create test spec" busy={busy} disabled={!!missing}
        hint={missing ? "Still needed: a title" : "Ctrl+Enter"} onCancel={onClose} onConfirm={save} />
    </Modal>
  );
}

export function SpecModal({ group, specId, onClose, onChanged, toast }: {
  group: Group; specId: number; onClose: () => void; onChanged: () => void; toast: Toast;
}) {
  const [s, setS] = useState<SpecDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [newCase, setNewCase] = useState({ title: "", steps: "", expected: "" });
  const [failing, setFailing] = useState<{ c: Case; result: Result } | null>(null);
  const [note, setNote] = useState("");
  const [del, setDel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const can = group.can.specs && !group.archived;
  const load = useCallback(() => {
    crmGet<SpecDetail>(`/api/task-groups/${group.id}/specs/${specId}`).then((r) => { setS(r.data); setErr(null); }).catch((e) => setErr(errText(e)));
  }, [group.id, specId]);
  useEffect(() => { load(); }, [load]);
  const apply = (r: { data: SpecDetail; message?: string }) => { setS(r.data); if (r.message) toast(r.message); onChanged(); };
  const run = async (c: Case, result: Result, n = "") => {
    try { apply(await crmPost<SpecDetail>(`/api/task-groups/${group.id}/specs/${specId}/cases/${c.id}/run`, { result, note: n })); setFailing(null); setNote(""); }
    catch (e) { toast(errText(e), "err"); }
  };
  const addCase = async () => {
    try { apply(await crmPost<SpecDetail>(`/api/task-groups/${group.id}/specs/${specId}/cases`, newCase)); setNewCase({ title: "", steps: "", expected: "" }); }
    catch (e) { toast(errText(e), "err"); }
  };
  const upload = async (f: File) => {
    try { apply(await crmUpload<SpecDetail>(`/api/task-groups/${group.id}/specs/${specId}/files`, f)); } catch (e) { toast(errText(e), "err"); }
  };
  return (
    <Modal title={s ? `${s.code} · ${s.title}` : "Test specification"} xl onClose={onClose}>
      {err && <ErrorBox error={err} onRetry={load} />}
      {!s && !err && <Spinner />}
      {s && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <div>
              <p className="text-xs text-muted">{group.name} ▸ <b className="text-purple-700 dark:text-purple-300">{s.code}</b> · version {s.version}</p>
              <h2 className="mt-1 text-xl font-bold text-primary">{s.title}</h2>
              {s.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-secondary">{s.description}</p>}
              <p className="mt-1 text-xs text-muted">{[s.requirement_code && `Meets ${s.requirement_code}`, s.task_code && `Task ${s.task_code}`].filter(Boolean).join(" · ")}</p>
            </div>
            <section>
              <h3 className="mb-2 text-sm font-bold text-primary">Test cases · {s.case_rows.length}</h3>
              <div className="overflow-x-auto rounded-card border border-subtle">
                <table className="w-full text-sm">
                  <thead className="bg-surface-2 text-left text-xs text-muted"><tr>
                    <th className="px-3 py-2">Case</th><th className="px-3 py-2">Steps · expected</th><th className="px-3 py-2">Last result</th>{can && <th className="px-3 py-2">Record a run</th>}
                  </tr></thead>
                  <tbody>
                    {s.case_rows.map((c) => (
                      <tr key={c.id} className="border-t border-subtle align-top">
                        <td className="px-3 py-2"><b className="text-xs text-purple-700 dark:text-purple-300">{c.code}</b><br /><span className="font-semibold">{c.title}</span></td>
                        <td className="max-w-xs px-3 py-2 text-xs text-secondary"><span className="whitespace-pre-wrap">{c.steps || "—"}</span>{c.expected && <><br /><b>Expect:</b> {c.expected}</>}</td>
                        <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${RESULT_LOOK[c.last_result]}`}>{c.last_result}</span>
                          {c.last_run_at && <span className="mt-1 block text-[11px] text-muted">{c.last_run_by_name} · {fmtDateTime12(c.last_run_at)}</span>}
                          {c.last_note && <span className="mt-1 block text-[11px] text-secondary">{c.last_note}</span>}</td>
                        {can && (
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              <button type="button" onClick={() => void run(c, "Pass")} className="inline-flex items-center gap-1 rounded-control bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700"><CheckCircle2 size={13} />Pass</button>
                              <button type="button" onClick={() => setFailing({ c, result: "Fail" })} className="inline-flex items-center gap-1 rounded-control bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700"><XCircle size={13} />Fail</button>
                              <button type="button" onClick={() => setFailing({ c, result: "Blocked" })} className="rounded-control bg-amber-500 px-2 py-1 text-xs font-semibold text-white hover:bg-amber-600">Blocked</button>
                              <button type="button" aria-label={`Delete ${c.code}`} onClick={async () => {
                                try { apply(await crmDelete<SpecDetail>(`/api/task-groups/${group.id}/specs/${specId}/cases/${c.id}`)); } catch (e) { toast(errText(e), "err"); }
                              }} className="rounded-control px-1.5 py-1 text-muted hover:text-danger"><Trash2 size={13} /></button>
                            </div>
                            {failing?.c.id === c.id && (
                              <div className="mt-2 space-y-1">
                                <input autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} placeholder={`What ${failing.result === "Fail" ? "failed" : "blocked it"}?`} className={`${inputCls} !min-h-[32px] text-xs`} aria-label="What failed" />
                                <div className="flex gap-1">
                                  <button type="button" disabled={note.trim().length < 5} onClick={() => void run(c, failing.result, note)} className="rounded-control bg-slate-800 px-2 py-1 text-xs font-semibold text-white disabled:opacity-50">Save {failing.result}</button>
                                  <button type="button" onClick={() => { setFailing(null); setNote(""); }} className="px-2 py-1 text-xs text-secondary">Cancel</button>
                                </div>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                    {s.case_rows.length === 0 && <tr><td colSpan={4} className="px-3 py-4 text-center text-sm text-muted">No test cases yet.</td></tr>}
                  </tbody>
                </table>
              </div>
              {can && (
                <div className="mt-3 grid gap-2 rounded-card border border-dashed border-subtle p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <input value={newCase.title} onChange={(e) => setNewCase((x) => ({ ...x, title: e.target.value }))} placeholder="New test case title" className={inputCls} aria-label="Test case title" />
                  <input value={newCase.steps} onChange={(e) => setNewCase((x) => ({ ...x, steps: e.target.value }))} placeholder="Steps" className={inputCls} aria-label="Steps" />
                  <input value={newCase.expected} onChange={(e) => setNewCase((x) => ({ ...x, expected: e.target.value }))} placeholder="Expected result" className={inputCls} aria-label="Expected result" />
                  <button type="button" disabled={newCase.title.trim().length < 3} onClick={() => void addCase()}
                    className="inline-flex items-center justify-center gap-1 rounded-control bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-800 disabled:opacity-50"><Plus size={14} />Add</button>
                </div>
              )}
            </section>
          </div>
          <aside className="space-y-4">
            <section className="rounded-card border border-subtle bg-surface-1 p-3 shadow-raised">
              <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-bold">Document versions</h3>
                {can && <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-control bg-purple-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-purple-800"><Upload size={13} />Upload {s.version ? "new version" : "document"}</button>}
                <input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
              </div>
              {s.files.length === 0 ? <p className="text-sm text-muted">No document yet.</p> : (
                <ol className="space-y-2">
                  {s.files.map((f, i) => (
                    <li key={f.id}>
                      <a href={fileViewHref(f.url, f.name) || "#"} target="_blank" rel="noreferrer" className={`flex items-center gap-2 rounded-control border px-2.5 py-2 hover:bg-surface-2 ${i === 0 ? "border-purple-300" : "border-subtle"}`}>
                        <span className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded bg-red-100 text-[10px] font-bold text-red-800">{(f.name.split(".").pop() || "DOC").toUpperCase().slice(0, 4)}</span>
                        <span className="min-w-0 text-xs"><b className="block truncate text-sm text-primary">{f.name}</b>v{f.version} · {f.uploaded_by_name} · {fmtDateTime12(f.uploaded_at)}{i === 0 && " · latest"}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="rounded-card border border-subtle bg-surface-1 p-3 shadow-raised">
              <h3 className="mb-2 text-sm font-bold">Results</h3>
              <div className="flex flex-wrap gap-1.5">{RESULTS.map((r) => <span key={r} className={`rounded-full px-2.5 py-1 text-xs font-bold ${RESULT_LOOK[r]}`}>{s.results[r]} {r}</span>)}</div>
              <h4 className="mb-1 mt-3 text-xs font-bold uppercase tracking-wide text-muted">Last runs</h4>
              <ol className="max-h-56 space-y-1 overflow-auto text-xs text-secondary">
                {s.runs.map((r, i) => <li key={i}><b>{r.case}</b> <span className={`rounded px-1 ${RESULT_LOOK[r.result]}`}>{r.result}</span> · {r.by} · {fmtDateTime12(r.at)}{r.note ? ` — ${r.note}` : ""}</li>)}
                {s.runs.length === 0 && <li className="text-muted">Nothing run yet.</li>}
              </ol>
            </section>
            {(group.can.delete_item) && (
              <button type="button" onClick={() => setDel(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline dark:text-red-300"><Trash2 size={15} />Delete {s.code}</button>
            )}
          </aside>
        </div>
      )}
      {s && del && (
        <ConfirmModal title={`Delete ${s.code}?`} message="The document versions, test cases and runs go with it." confirmLabel="Delete" danger
          onClose={() => setDel(false)} onConfirm={async () => {
            try { await crmDelete(`/api/task-groups/${group.id}/specs/${specId}`); toast(`${s.code} deleted.`); onChanged(); onClose(); }
            catch (e) { toast(errText(e), "err"); setDel(false); }
          }} />
      )}
    </Modal>
  );
}
