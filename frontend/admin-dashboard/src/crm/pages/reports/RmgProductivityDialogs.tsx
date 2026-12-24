/** RMG Productivity — the names behind a number, and RMG's own numbers & notes. */
import { useEffect, useMemo, useState } from "react";
import { ClipboardList, FileSpreadsheet, History, ListChecks, PencilLine, Search, UserRound } from "lucide-react";

import { crmGet, crmPut, qs } from "../../api";
import { CrmLink } from "../../router";
import { CONTROL } from "../../components/controlTower";
import { DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox, WhatHappens, useCtrlEnter } from "../../components/dialogKit";
import { ErrorBox, Modal, btnSecondary } from "../../components/ui";
import { entryNumbers, show } from "./rmgProductivityModel";
import type { Ask, Detail, Person, Report } from "./rmgProductivityModel";

const API = "/api/reports/rmg-productivity";
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function BehindTheNumber({ ask, month, personId, personName, onClose }: {
  ask: Ask; month: string; personId: number | null; personName: string | null; onClose: () => void;
}) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setError("");
    crmGet<Detail>(`${API}/details${qs({ metric: ask.metric, scope: ask.scope, month, person_id: personId ?? undefined })}`)
      .then((r) => alive && setData(r.data))
      .catch((e) => alive && setError(e?.message || "Could not load the list"));
    return () => { alive = false; };
  }, [ask.metric, ask.scope, month, personId, tick]);

  const rows = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.rows || []).filter((r) => {
      const text = `${r.title} ${r.position || ""} ${r.customer || ""} ${r.note || ""} ${r.by || ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [data, q]);
  const typed = data?.added.reduce((s, a) => s + a.n, 0) || 0;
  const listed = data?.rows.reduce((s, r) => s + r.n, 0) || 0;
  const noun = data?.openings ? "opening" : "record";

  return (
    <Modal xl title={data?.label || "The list behind this number"} onClose={onClose}
      hero={<DialogHero tone="sky" icon={ListChecks} eyebrow={data ? `${data.period}${personName ? ` · ${personName}` : " · whole team"}` : "Loading…"}
        title={data ? `${data.label}: ${show(data.total, data.unit)}` : "The list behind this number"} subtitle={data?.hint} />}
      footer={<div className="flex justify-end"><button type="button" className={btnSecondary} onClick={onClose}>Close</button></div>}>
      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />
        : !data ? <div className="h-48 animate-pulse rounded-xl bg-surface-2" aria-label="Loading" />
          : (
            <div className="space-y-4">
              {data.added.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  <b>{data.total} = {listed} in Orbit + {typed} added by hand.</b>{" "}
                  {data.added.map((a) => `${a.name} added ${a.n} (${a.month})`).join(" · ")}. Added numbers have no names in the list below.
                </div>
              )}
              {data.rows.length === 0 ? (
                <p className="rounded-xl border border-dashed border-subtle p-8 text-center text-sm text-muted">Nothing is recorded in Orbit for this number.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                      <input className={`${CONTROL} !w-full pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, position, customer, note" aria-label="Search the list" />
                    </label>
                    <span className="text-sm text-secondary">
                      {q ? `${rows.length} of ${data.rows.length}` : data.rows.length} {data.rows.length === 1 ? "row" : "rows"}
                      {data.openings && ` · ${listed} ${noun}${listed === 1 ? "" : "s"}`}
                    </span>
                  </div>
                  <div className="max-h-[55vh] overflow-auto rounded-xl border border-subtle">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead className="sticky top-0 z-10 bg-surface-2 text-left text-xs font-semibold text-secondary">
                        <tr>
                          <th className="px-3 py-2">Name</th><th className="px-3 py-2">Position · customer</th>
                          {data.openings && <th className="px-3 py-2 text-right">Openings</th>}
                          <th className="px-3 py-2">Date</th><th className="px-3 py-2">Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={`${r.kind}-${r.id}-${i}`} className="border-t border-subtle align-top">
                            <td className="px-3 py-2 font-semibold text-primary">
                              {r.path ? <CrmLink to={r.path} className="text-brand-600 hover:underline dark:text-brand-300">{r.title}</CrmLink> : r.title}
                            </td>
                            <td className="px-3 py-2 text-secondary">{[r.position, r.customer].filter(Boolean).join(" · ") || "—"}</td>
                            {data.openings && <td className="px-3 py-2 text-right font-semibold tabular-nums text-primary">{r.n}</td>}
                            <td className="whitespace-nowrap px-3 py-2 text-secondary">{day(r.on)}</td>
                            <td className="px-3 py-2 text-secondary">{r.note || "—"}{r.by && <span className="block text-xs text-muted">by {r.by}</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {rows.length === 0 && <p className="p-6 text-center text-sm text-muted">No match for “{q}”.</p>}
                  </div>
                </>
              )}
            </div>
          )}
    </Modal>
  );
}

export function AddMyNumbers({ month, label, people, canAddFor, startWith, onClose, onSaved }: {
  month: string; label: string; people: Person[]; canAddFor: number[]; startWith: number;
  onClose: () => void; onSaved: (msg: string) => void;
}) {
  const [who, setWho] = useState(startWith);
  const [report, setReport] = useState<Report | null>(null);
  const [nums, setNums] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");

  // That person's own month: what Orbit already counts, and what was typed before.
  useEffect(() => {
    let alive = true;
    setReport(null);
    setFail("");
    crmGet<Report>(`${API}${qs({ month, person_id: who })}`)
      .then((r) => {
        if (!alive) return;
        const mine = r.data.entries.find((e) => e.user_id === who);
        setNums(Object.fromEntries(Object.entries(mine?.numbers || {}).map(([k, v]) => [k, String(v)])));
        setNotes({ ...(mine?.notes || {}) });
        setDirty(false);
        setReport(r.data);
      })
      .catch((e) => alive && setFail(e?.message || "Could not load this month"));
    return () => { alive = false; };
  }, [month, who]);

  const addable = (report?.metrics || []).filter((m) => m.can_add);
  const mixed = addable.filter((m) => !m.manual);
  const manual = addable.filter((m) => m.manual);
  const parsed = entryNumbers(Object.fromEntries(addable.map((m) => [m.key, nums[m.key] || ""])));
  const saved = report?.entries.find((e) => e.user_id === who);
  const name = people.find((p) => p.user_id === who)?.name || "";
  const type = (k: string, v: string) => { setNums((n) => ({ ...n, [k]: v })); setDirty(true); };

  const save = async () => {
    if (busy || !report || !dirty || parsed.problem) return;
    setBusy(true);
    setFail("");
    try {
      const r = await crmPut(`${API}/entry`, {
        month, person_id: who, numbers: parsed.numbers,
        notes: Object.fromEntries(report.note_fields.map((f) => [f.key, (notes[f.key] || "").trim() || null])),
      });
      onSaved(r.message || "Saved in the report");
    } catch (e: any) {
      setFail(e?.message || "Could not save");
      setBusy(false);
    }
  };
  useCtrlEnter(save);

  const box = (k: string, id: string) => (
    <input id={id} inputMode="numeric" className={`${CONTROL} !w-24 text-right text-base font-bold tabular-nums`} value={nums[k] || ""}
      onChange={(e) => type(k, e.target.value)} placeholder="—" />
  );

  return (
    <Modal xl title="Add my numbers and notes" onClose={onClose} dirty={dirty}
      hero={<DialogHero tone="emerald" icon={PencilLine} eyebrow={`RMG Productivity · ${label}`} title="Add my numbers and notes"
        subtitle="Only what Orbit does not have. It is shown in the report as added by you." person={{ name }} />}
      footer={<DialogActions tone="emerald" icon={PencilLine} label="Save in the report" busy={busy} disabled={!dirty || !report || !!parsed.problem}
        onCancel={onClose} onConfirm={save} hint={parsed.problem || (!dirty ? "Nothing changed yet" : undefined)} />}>
      <div className="space-y-4">
        <DialogFailure message={fail} />
        {canAddFor.length > 1 && (
          <label className="flex flex-wrap items-center gap-3 text-sm font-semibold text-secondary">
            <UserRound className="h-4 w-4" aria-hidden /> Whose numbers
            <select className={CONTROL} value={who} disabled={dirty} onChange={(e) => setWho(Number(e.target.value))}>
              {people.filter((p) => canAddFor.includes(p.user_id)).map((p) => <option key={p.user_id} value={p.user_id}>{p.name}</option>)}
            </select>
            {dirty && <span className="text-xs font-normal text-muted">Save or cancel first to change the person</span>}
          </label>
        )}
        {!report ? (!fail && <div className="h-64 animate-pulse rounded-xl bg-surface-2" aria-label="Loading" />) : (
          <>
            <DialogSection n={1} tone="emerald" title="Work that is missing in Orbit" optional
              hint="Orbit counts what was recorded. Type only the extra ones — do not repeat what Orbit already has.">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-semibold text-muted">
                    <tr><th className="py-1.5">Figure</th><th className="px-3 text-right">In Orbit</th><th className="px-3 text-right">Add</th><th className="pl-3 text-right">Report shows</th></tr>
                  </thead>
                  <tbody>
                    {mixed.map((m) => {
                      const extra = parsed.numbers[m.key] ?? 0;
                      return (
                        <tr key={m.key} className="border-t border-subtle">
                          <td className="py-2 pr-2"><label htmlFor={`rmg-${m.key}`} className="font-semibold text-primary">{m.label}</label></td>
                          <td className="px-3 text-right tabular-nums text-secondary">{m.available ? m.in_orbit ?? 0 : "—"}</td>
                          <td className="px-3 py-1.5 text-right">{m.available ? box(m.key, `rmg-${m.key}`) : <span className="text-xs text-muted">No record this month</span>}</td>
                          <td className="pl-3 text-right text-base font-bold tabular-nums text-primary">{m.available ? (m.in_orbit ?? 0) + extra : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </DialogSection>
            <DialogSection n={2} tone="emerald" title="Customers" optional hint="Orbit does not record these. Type 0 when there was none.">
              <div className="grid gap-3 sm:grid-cols-3">
                {manual.map((m) => (
                  <div key={m.key} className="flex items-center justify-between gap-3 rounded-xl border border-subtle px-3 py-2">
                    <label htmlFor={`rmg-${m.key}`} className="text-sm font-semibold text-primary">{m.label}</label>
                    {box(m.key, `rmg-${m.key}`)}
                  </div>
                ))}
              </div>
            </DialogSection>
            <DialogSection n={3} tone="emerald" title="Notes for the review" optional>
              <div className="grid gap-4 md:grid-cols-2">
                {report.note_fields.map((f) => (
                  <ReasonBox key={f.key} id={`rmg-note-${f.key}`} label={f.label} value={notes[f.key] || ""} max={2000} rows={3} tone="emerald"
                    onChange={(v) => { setNotes((n) => ({ ...n, [f.key]: v })); setDirty(true); }} />
                ))}
              </div>
            </DialogSection>
            <WhatHappens tone="emerald" items={[
              { icon: ClipboardList, text: "The report shows Orbit's number + yours, with your name beside it." },
              { icon: ListChecks, text: "If the same work is entered in Orbit later, clear your number here, or it counts twice." },
              { icon: FileSpreadsheet, text: "The Excel download has them too." },
              { icon: History, text: saved?.saved_at ? `Last saved ${new Date(saved.saved_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Saving again replaces it; clear a box to remove it.` : "You can change them any time. Clear a box to remove a number." },
            ]} />
          </>
        )}
      </div>
    </Modal>
  );
}
