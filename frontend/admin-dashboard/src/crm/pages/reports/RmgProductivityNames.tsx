/** Reports ▸ RMG Productivity ▸ Manage names (24 Dec 2026) — Admin / CEO only.
 *
 * Orbit lists the RMG role and everyone who ever screened a candidate. Here
 * Admin takes a name out (someone who no longer does RMG work), puts it back, or
 * puts in a login Orbit does not list. Only the LIST changes: the work a person
 * did stays in the team's numbers.
 */
import { useEffect, useMemo, useState } from "react";
import { EyeOff, History, Search, Sigma, UserRoundCog, UserRoundPlus } from "lucide-react";

import { crmGet, crmPut } from "../../api";
import { CONTROL } from "../../components/controlTower";
import { DialogActions, DialogFailure, DialogHero, DialogSection, WhatHappens, useCtrlEnter } from "../../components/dialogKit";
import { ErrorBox, Modal } from "../../components/ui";
import { namesChanged, namesPayload } from "./rmgProductivityModel";
import type { NameRow, NamesPage } from "./rmgProductivityModel";

const API = "/api/reports/rmg-productivity/names";
const FOUND = 6;

export function ManageNames({ onClose, onSaved }: { onClose: () => void; onSaved: (msg: string, hidden: number[]) => void }) {
  const [page, setPage] = useState<NamesPage | null>(null);
  const [rows, setRows] = useState<NameRow[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setError("");
    crmGet<NamesPage>(API)
      .then((r) => { if (alive) { setPage(r.data); setRows(r.data.people); } })
      .catch((e) => alive && setError(e?.message || "Could not load the names"));
    return () => { alive = false; };
  }, [tick]);

  const dirty = !!page && namesChanged(page.people, rows);
  const shown = rows.filter((r) => r.shown).length;
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t || !page) return [];
    const here = new Set(rows.map((r) => r.user_id));
    return page.others.filter((o) => !here.has(o.user_id) && o.name.toLowerCase().includes(t));
  }, [q, page, rows]);

  const flip = (id: number) => setRows((all) => all.map((r) => (r.user_id === id ? { ...r, shown: !r.shown } : r)));
  const putIn = (o: { user_id: number; name: string }) => {
    setRows((all) => [...all, { ...o, is_rmg: false, login_off: false, automatic: false, shown: true, screened: 0 }]);
    setQ("");
  };

  const save = async () => {
    if (busy || !dirty) return;
    setBusy(true);
    setFail("");
    const body = namesPayload(rows);
    try {
      const r = await crmPut(API, body);
      onSaved(r.message || "Names saved", rows.filter((x) => !x.shown).map((x) => x.user_id));
    } catch (e: any) {
      setFail(e?.message || "Could not save");
      setBusy(false);
    }
  };
  useCtrlEnter(save);

  return (
    <Modal medium title="Manage names" onClose={onClose} dirty={dirty}
      hero={<DialogHero tone="indigo" icon={UserRoundCog} eyebrow="RMG Productivity · Admin and CEO only" title="Manage names"
        subtitle="Choose whose names are in this report." chips={page ? <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/20">{shown} shown{rows.length > shown ? ` · ${rows.length - shown} removed` : ""}</span> : undefined} />}
      footer={<DialogActions tone="indigo" icon={UserRoundCog} label="Save names" busy={busy} disabled={!dirty} onCancel={onClose} onConfirm={save}
        hint={page && !dirty ? "Nothing changed yet" : undefined} />}>
      <div className="space-y-4">
        <DialogFailure message={fail} />
        {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />
          : !page ? <div className="h-56 animate-pulse rounded-xl bg-surface-2" aria-label="Loading" />
            : (
              <>
                <DialogSection n={1} tone="indigo" title="Names in the report" hint="Switch a name off to remove it. Switch it on to bring it back.">
                  <ul className="divide-y divide-subtle rounded-xl border border-subtle">
                    {rows.map((r) => (
                      <li key={r.user_id} className="flex items-center gap-3 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className={`break-words text-sm font-semibold ${r.shown ? "text-primary" : "text-muted line-through"}`}>{r.name}</p>
                          <p className="text-xs text-muted">
                            {[r.is_rmg ? "RMG" : "Not in the RMG role", r.login_off && "login switched off",
                              r.screened > 0 && `${r.screened} screened since ${page.since}`].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <span className={`text-xs font-semibold ${r.shown ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`} aria-hidden>{r.shown ? "Shown" : "Removed"}</span>
                        <button type="button" role="switch" aria-checked={r.shown} aria-label={`Show ${r.name}`} onClick={() => flip(r.user_id)}
                          className={`relative !min-h-0 h-6 w-11 shrink-0 rounded-full transition-colors ${r.shown ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-600"}`}>
                          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform ${r.shown ? "translate-x-5" : ""}`} />
                        </button>
                      </li>
                    ))}
                    {rows.length === 0 && <li className="p-6 text-center text-sm text-muted">Nobody has the RMG role yet. Add a person below.</li>}
                  </ul>
                </DialogSection>
                <DialogSection n={2} tone="indigo" title="Add another person" optional hint="Someone with an Orbit login who is not in the list above.">
                  <label className="relative block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input className={`${CONTROL} !w-full pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name" aria-label="Find a person to add" />
                  </label>
                  {q.trim() && (
                    <ul className="mt-2 divide-y divide-subtle rounded-xl border border-subtle">
                      {found.slice(0, FOUND).map((o) => (
                        <li key={o.user_id} className="flex items-center gap-3 px-3 py-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{o.name}</span>
                          <button type="button" onClick={() => putIn(o)} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-[#fff] hover:bg-indigo-700">
                            <UserRoundPlus size={13} aria-hidden /> Add
                          </button>
                        </li>
                      ))}
                      {found.length === 0 && <li className="p-3 text-center text-sm text-muted">No active login with this name outside the list.</li>}
                      {found.length > FOUND && <li className="p-2 text-center text-xs text-muted">{found.length - FOUND} more. Type more of the name.</li>}
                    </ul>
                  )}
                </DialogSection>
                <WhatHappens tone="indigo" items={[
                  { icon: EyeOff, text: "A removed name leaves the person list, the cards, the table and the Excel, for everyone." },
                  { icon: Sigma, text: "The work that person did stays in the whole team's numbers." },
                  { icon: History, text: "You can change this any time. Each change is in Access Control ▸ Audit log." },
                ]} />
              </>
            )}
      </div>
    </Modal>
  );
}
