/**
 * Users ▸ Manage ▸ Roles & tabs (24 Dec 2026) — roles and this person's own tabs on
 * ONE page, inside the Manage window (it was a second window on top).
 *
 * Reported: "I unticked the Emails tab for Amit but he still sees it." The old window
 * saved a list that was only ever added to the role. Here every tab is ticked as the
 * person really gets it; what differs from the role is saved (`userTabsModel.ts`), and
 * the server refuses a hidden tab as well.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, EyeOff, Info, Layers, Plus, RotateCcw, Search, ShieldCheck } from "lucide-react";

import { crmGet, crmPost } from "../../api";
import { ErrorBox, Spinner, btnPrimary, btnSecondary } from "../ui";
import { modeSatisfies, type AccessMode } from "../../useAccess";
import {
  GROUPS, draftOf, exceptionWords, isOn, levelOf, raisedKeys, roleLevels, rowsOf, sameDraft, setLevel, stateOf, toggleSection, toggleTab,
  type AccessPage, type Draft, type Row, type RowState,
} from "./userTabsModel";

type RoleOpt = { id: number; name: string; is_active: boolean };
const BUILTIN = ["CEO", "Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"];
const LEVELS: { key: AccessMode; label: string }[] = [
  { key: "view", label: "View only" }, { key: "edit", label: "Can edit" }, { key: "create", label: "Full (add, edit)" },
];
const LEVEL_WORD: Record<string, string> = { view: "view", edit: "edit", create: "full" };
const STATE_LOOK: Record<RowState, { word: string; cls: string }> = {
  role: { word: "From role", cls: "bg-surface-2 text-secondary" },
  extra: { word: "Extra", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" },
  hidden: { word: "Hidden", cls: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" },
  off: { word: "Not in role", cls: "bg-surface-2 text-muted" },
};
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/* ------------------------------------------------------------------ roles */
function RolesSection({ page, onSaved, toast, blocked }: {
  page: AccessPage; onSaved: () => void; toast: (m: string, k?: "ok" | "err") => void; blocked: boolean;
}) {
  const [customs, setCustoms] = useState<RoleOpt[] | null>(null);
  const [error, setError] = useState("");
  const [builtin, setBuiltin] = useState(page.roles);
  const [custom, setCustom] = useState(page.custom_roles);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setBuiltin(page.roles); setCustom(page.custom_roles); }, [page.roles, page.custom_roles]);
  useEffect(() => {
    crmGet<{ custom: RoleOpt[] }>("/api/roles").then((r) => setCustoms(r.data?.custom ?? []))
      .catch((e) => setError((e as Error).message));
  }, []);
  const changed = !sameSet(builtin, page.roles) || !sameSet(custom, page.custom_roles);
  const none = builtin.length + custom.length === 0;
  const flip = (list: string[], set: (v: string[]) => void, name: string) =>
    set(list.includes(name) ? list.filter((x) => x !== name) : [...list, name]);
  const save = async () => {
    setBusy(true);
    try {
      const res = await crmPost(`/api/users/${page.user_id}/roles`, {
        roles: builtin,
        // Only once the list has loaded — a failed read must not strip a role.
        ...(customs ? { custom_roles: customs.filter((c) => custom.includes(c.name)).map((c) => c.id) } : {}),
      });
      toast(res.message || "Roles saved");
      onSaved();
    } catch (e) { toast((e as Error).message || "Could not save the roles", "err"); }
    finally { setBusy(false); }
  };
  const chip = (name: string, on: boolean, click: () => void, extra = "") => (
    <button key={name} type="button" role="checkbox" aria-checked={on} onClick={click} disabled={busy}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${on
        ? "border-brand-600 bg-brand-600 text-white" : "border-subtle bg-surface-1 text-secondary hover:border-strong"}`}>
      {on ? <Check size={12} aria-hidden /> : <Plus size={12} aria-hidden />}{name.replace(/_/g, " ")}{extra}
    </button>
  );
  return (
    <section className="rounded-xl border border-subtle bg-surface-1 p-4" aria-labelledby="ut-roles">
      <header className="mb-3 flex flex-wrap items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"><ShieldCheck size={16} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span id="ut-roles" className="block text-sm font-bold text-primary">1 · Roles</span>
          <span className="block text-xs text-muted">The normal way to give access. The tabs below follow every role ticked here.</span>
        </span>
        {changed && (
          <span className="flex items-center gap-2">
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => { setBuiltin(page.roles); setCustom(page.custom_roles); }}>Undo</button>
            <button type="button" className={btnPrimary} disabled={busy || none || blocked} onClick={() => void save()}
              title={blocked ? "Save or undo the tab changes first" : none ? "Keep at least one role, or deactivate the login" : undefined}>
              {busy ? "Saving…" : "Save roles"}
            </button>
          </span>
        )}
      </header>
      <div className="flex flex-wrap gap-2">
        {BUILTIN.map((r) => chip(r, builtin.includes(r), () => flip(builtin, setBuiltin, r)))}
        {(customs ?? []).filter((c) => c.is_active || custom.includes(c.name)).map((c) =>
          chip(c.name, custom.includes(c.name), () => flip(custom, setCustom, c.name), c.is_active ? "" : " (inactive)"))}
      </div>
      {changed && blocked && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Save or undo the tab changes below first.</p>}
      {error && <p className="mt-2 text-xs text-danger">Custom roles could not be loaded ({error}) — saving changes built-in roles only.</p>}
    </section>
  );
}

/* ------------------------------------------------------------------- tabs */
function TabRow({ page, draft, row, onChange }: { page: AccessPage; draft: Draft; row: Row; onChange: (d: Draft) => void }) {
  const state = stateOf(page, draft, row.key);
  const on = isOn(state);
  const level = levelOf(page, draft, row.key);
  const roleLevel = page.role_tabs[row.key];
  const raised = !!roleLevel && !!draft.add[row.key];
  const look = STATE_LOOK[state];
  const derived = row.key === "leave-desk" && !draft.hide.includes(row.key) && !on;
  return (
    <li className={`rounded-lg border px-3 py-2 ${state === "hidden" ? "border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/20"
      : state === "extra" ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20" : "border-subtle bg-surface-1"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <label className={`flex min-w-0 flex-1 items-center gap-2.5 text-sm ${derived ? "" : "cursor-pointer"}`}>
          <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand-600" checked={on} disabled={derived}
            onChange={() => onChange(toggleTab(page, draft, row.key))} />
          <span className="min-w-0">
            <span className={`font-semibold ${on ? "text-primary" : "text-muted"}`}>{row.label}</span>
            {row.where && <span className="ml-1.5 text-[11px] text-muted">{row.where}</span>}
          </span>
        </label>
        {on && level && (
          <select value={level} aria-label={`What they can do in ${row.label}`}
            onChange={(e) => onChange(setLevel(page, draft, row.key, e.target.value))}
            className="h-7 rounded-md border border-subtle bg-surface-1 px-1.5 text-xs text-primary">
            {LEVELS.filter((l) => !roleLevel || modeSatisfies(l.key, roleLevel as AccessMode)).map((l) =>
              <option key={l.key} value={l.key}>{l.label}</option>)}
          </select>
        )}
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${raised ? STATE_LOOK.extra.cls : look.cls}`}>
          {raised ? `Role: ${LEVEL_WORD[roleLevel]} → ${LEVEL_WORD[draft.add[row.key]]}` : look.word}
        </span>
      </div>
      {on && row.subtabs.length > 0 && (
        <details className="mt-1.5 pl-6" open={row.subtabs.some((s) => draft.hide.includes(`${row.key}/${s.key}`)) || undefined}>
          <summary className="cursor-pointer text-[11px] font-semibold text-brand-600 dark:text-brand-300">
            {row.subtabs.length} sections inside
          </summary>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {row.subtabs.map((s) => {
              const off = draft.hide.includes(`${row.key}/${s.key}`);
              return (
                <button key={s.key} type="button" role="checkbox" aria-checked={!off && !s.off_in_role} disabled={s.off_in_role}
                  title={s.off_in_role ? "Switched off in the role — change it on Roles & permissions" : off ? "Hidden for this person" : "Shown as in the role"}
                  onClick={() => onChange(toggleSection(draft, row.key, s.key))}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${off
                    ? "border-rose-300 bg-rose-50 text-rose-800 line-through dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                    : "border-subtle bg-surface-1 text-secondary hover:border-strong"}`}>
                  {off || s.off_in_role ? <EyeOff size={11} aria-hidden /> : <Check size={11} aria-hidden />}{s.label}
                </button>
              );
            })}
          </div>
        </details>
      )}
    </li>
  );
}

export function UserTabsPanel({ userId, name, onSaved, onDirty, toast }: {
  userId: number; name: string;
  onSaved: () => void;
  /** Unsaved ticks — the Manage window asks before closing. */
  onDirty?: (dirty: boolean) => void;
  toast: (m: string, k?: "ok" | "err") => void;
}) {
  const [page, setPage] = useState<AccessPage | null>(null);
  const [draft, setDraft] = useState<Draft>({ add: {}, hide: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState(false);
  const url = `/api/users/${userId}/tab-access`;

  const show = (p: AccessPage) => { setPage(p); setDraft(draftOf(p)); };
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<AccessPage>(url);
      if (!Array.isArray(r.data?.tabs)) throw new Error("This screen needs a newer server — restart or deploy the backend.");
      show(r.data);
    } catch (e) { setError((e as Error).message); }
  }, [url]);
  useEffect(() => { void load(); }, [load]);

  const saved = useMemo(() => (page ? draftOf(page) : { add: {}, hide: [] }), [page]);
  const legacy = !!page?.exceptions?.legacy;
  const dirty = !sameDraft(draft, saved);
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);

  const rows = useMemo(() => (page ? rowsOf(page) : []), [page]);
  if (error) return <ErrorBox error={error} onRetry={() => void load()} />;
  if (!page) return <Spinner label="Reading their tabs…" />;

  const save = async () => {
    setBusy(true);
    try {
      const r = await crmPost<AccessPage>(url, { add: draft.add, hide: draft.hide });
      show(r.data);
      toast(r.message || "Tabs saved");
      onSaved();
    } catch (e) { toast((e as Error).message || "Could not save the tabs", "err"); }
    finally { setBusy(false); }
  };
  const term = q.trim().toLowerCase();
  const isException = (r: Row) => stateOf(page, draft, r.key) === "hidden" || !!draft.add[r.key]
    || draft.hide.some((k) => k.startsWith(`${r.key}/`));
  const shown = rows.filter((r) => (!term || r.label.toLowerCase().includes(term) || r.subtabs.some((s) => s.label.toLowerCase().includes(term)))
    && (!only || isException(r)));
  const labelOf = (k: string) => rows.find((r) => r.key === k)?.label ?? k;
  const offered = page.unticked_before.filter((k) => !draft.hide.includes(k));
  const raised = raisedKeys(page, draft).length;
  const words = exceptionWords(draft, raised);

  return (
    <div className="space-y-4">
      <RolesSection page={page} blocked={dirty} toast={toast} onSaved={() => { onSaved(); void load(); }} />

      <section className="rounded-xl border border-subtle bg-surface-1 p-4" aria-labelledby="ut-tabs">
        <header className="mb-3 flex flex-wrap items-start gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"><Layers size={16} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span id="ut-tabs" className="block text-sm font-bold text-primary">2 · Tabs for {name} only</span>
            <span className="block text-xs text-muted">Ticked = they see it. Untick to remove it from this login, tick to give an extra one. Nobody else changes.</span>
          </span>
        </header>

        {page.full ? (
          <p className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
            <Info size={15} className="mt-0.5 shrink-0" aria-hidden /> Admin and CEO always see every tab. To limit this person, change the role above.
          </p>
        ) : (
          <>
            {legacy && (
              <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
                <p className="flex items-start gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    These tabs were saved the old way, where unticking a tab of the role did nothing.
                    {page.unticked_before.length > 0
                      ? <> Not ticked in that save, but still shown to them: <b>{page.unticked_before.map(labelOf).join(", ")}</b>.</>
                      : <> Save once to move them to the new way.</>}
                  </span>
                </p>
                {raised > 0 && (
                  <p className="mt-1.5 pl-6">It also gave full rights on {raised} tab{raised === 1 ? "" : "s"} where the role gives less (green below).</p>
                )}
                <div className="flex flex-wrap gap-2">
                {offered.length > 0 && (
                  <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setDraft((d) => ({ ...d, hide: [...d.hide, ...offered] }))}>
                    <EyeOff size={13} aria-hidden /> Hide {offered.length === 1 ? "this one" : `these ${offered.length}`}
                  </button>
                )}
                {raised > 0 && (
                  <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setDraft((d) => roleLevels(page, d))}>
                    <RotateCcw size={13} aria-hidden /> Use the role's rights on {raised === 1 ? "that tab" : `those ${raised}`}
                  </button>
                )}
                </div>
              </div>
            )}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <label className="relative min-w-[12rem] flex-1">
                <Search size={14} className="absolute left-2.5 top-2.5 text-muted" aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a tab" aria-label="Find a tab"
                  className="h-9 w-full rounded-lg border border-subtle bg-surface-1 pl-8 pr-3 text-sm text-primary outline-none focus:border-brand-500" />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-secondary">
                <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={only} onChange={(e) => setOnly(e.target.checked)} />
                Only what differs from the role
              </label>
            </div>
            {GROUPS.map((g) => {
              const items = shown.filter((r) => r.group === g);
              if (!items.length) return null;
              return (
                <div key={g} className="mb-4">
                  <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{g}</h4>
                  <ul className="grid items-start gap-1.5 lg:grid-cols-2">
                    {items.map((r) => <TabRow key={r.key} page={page} draft={draft} row={r} onChange={setDraft} />)}
                  </ul>
                </div>
              );
            })}
            {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">{only && !term ? "Nothing differs — they see exactly what their roles give." : "No tab matches."}</p>}

            <footer className="sticky -bottom-5 z-10 -mx-4 -mb-4 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-subtle bg-surface-1 px-4 py-3">
              <span className="min-w-0 flex-1 text-xs text-secondary">
                {words ? <><b className="text-primary">{words}</b> compared with their roles</> : "Same as their roles"}
                <span className="block text-muted">They see it within 5 minutes, or at once after a refresh.</span>
              </span>
              {words && (
                <button type="button" className={btnSecondary} disabled={busy} onClick={() => setDraft({ add: {}, hide: [] })}>
                  <RotateCcw size={13} aria-hidden /> Back to their roles
                </button>
              )}
              {dirty && <button type="button" className={btnSecondary} disabled={busy} onClick={() => setDraft(saved)}>Undo</button>}
              <button type="button" className={btnPrimary} disabled={busy || (!dirty && !legacy)} onClick={() => void save()}>
                {busy ? "Saving…" : "Save tabs"}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
