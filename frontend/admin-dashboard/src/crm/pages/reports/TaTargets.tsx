/** Recruiter Productivity ▸ Targets (24 Dec 2026): RMG sets how many profiles each TA
 *  should send to RMG — a day, a week or a month, for this month or up to a year ahead —
 *  and sees who is on track; a TA sees their own row. */
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle, BellRing, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, History, PencilLine, Target,
  TrendingUp, UserRound, XCircle,
} from "lucide-react";

import { crmGet, crmPut, qs } from "../../api";
import { useDataChanged } from "../../lib/useDataChanged";
import { CONTROL } from "../../components/controlTower";
import { DialogActions, DialogFailure, DialogHero, DialogSection, WhatHappens, useCtrlEnter } from "../../components/dialogKit";
import { ErrorBox, Modal } from "../../components/ui";
import {
  STATE_WORDS, UNITS, VIEWS, draftOf, goLine, monthTotal, parseDraft, quickRanges, rangeLabel, sameTarget, targetWords, targetedFigures, workedOut,
} from "./taTargetsModel";
import type { Board, Draft, Progress, Range, Row, State, Target as TargetNumbers, Unit, View } from "./taTargetsModel";

/** The one figure that has a target (the server's `TARGET_KEYS`). */
const KEY = "sent_for_screening";
const API = "/api/reports/ta-targets";
const UNIT_WORDS: Record<Unit, string> = { day: "A day", week: "A week", month: "A month" };
/** Colour, icon and word together: never colour alone. */
export const STATE_LOOK: Record<State, { icon: typeof Clock3; text: string; bar: string }> = {
  done: { icon: CheckCircle2, text: "text-emerald-700 dark:text-emerald-300", bar: "#059669" },
  on_track: { icon: TrendingUp, text: "text-sky-700 dark:text-sky-300", bar: "#0284c7" },
  behind: { icon: AlertTriangle, text: "text-amber-700 dark:text-amber-300", bar: "#d97706" },
  missed: { icon: XCircle, text: "text-rose-700 dark:text-rose-300", bar: "#e11d48" },
  ahead: { icon: Circle, text: "text-muted", bar: "#94a3b8" },
};

export function ProgressBar({ p }: { p: Progress }) {
  return (
    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, p.pct || 0)}%`, background: STATE_LOOK[p.state || "ahead"].bar }} />
    </span>
  );
}

export function StateWord({ p }: { p: Progress }) {
  if (!p.state) return null;
  const { icon: Icon, text } = STATE_LOOK[p.state];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold ${text}`}><Icon size={12} aria-hidden /> {STATE_WORDS[p.state]}</span>;
}

export function TaTargets({ notify }: { notify: (msg: string, tone?: "ok" | "err") => void }) {
  const [view, setView] = useState<View>("day");
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<Board | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState<number[] | null>(null);
  const again = useCallback(() => setTick((t) => t + 1), []);
  useDataChanged(again, 0);
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    setError("");
    crmGet<Board>(`${API}${qs({ view, day: day || undefined })}`)
      .then((r) => { if (n === seq.current) setData(r.data); })
      .catch((e) => { if (n === seq.current) { setError(e?.message || "Could not load the targets"); setData(null); } });
  }, [view, day, tick]);
  useEffect(() => () => { seq.current += 1; }, []);

  if (error) return <ErrorBox error={error} onRetry={again} />;
  if (!data) return <div className="h-80 animate-pulse rounded-2xl border border-subtle bg-surface-2" aria-label="Loading" />;
  const cols = targetedFigures(data);
  const listed = data.rows.filter((r) => r.with_target);
  const without = data.rows.filter((r) => !r.with_target);
  const planned = data.rows.filter((r) => r.plan.some((m) => m.targets[KEY]));
  const anySet = planned.length > 0;
  const stand = (["done", "on_track", "behind", "missed"] as State[])
    .map((k) => ({ k, n: listed.filter((r) => Object.values(r.figures).some((c) => c.target != null && c.state === k)).length }))
    .filter((x) => x.n || (data.running ? x.k !== "missed" : x.k === "done" || x.k === "missed"));
  const arrow = "flex h-10 w-10 items-center justify-center rounded-full border border-subtle text-secondary hover:bg-surface-2 disabled:opacity-40";
  const fresh = data.view === view;

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised">
        <div className="flex max-w-full flex-wrap rounded-3xl bg-surface-2 p-1" role="group" aria-label="Period">
          {VIEWS.map((v) => (
            <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold sm:px-4 ${view === v.key ? "bg-brand-600 text-white" : "text-secondary hover:text-primary"}`}>{v.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={arrow} aria-label="Earlier" disabled={!fresh} onClick={() => setDay(data.previous)}><ChevronLeft size={18} aria-hidden /></button>
          <span className="min-w-[11rem] text-center">
            <b className="block text-base text-primary">{data.label}</b>
            <span className="text-xs text-muted">
              {data.running ? view === "day" ? (data.working_days ? "Today" : "Today · not a working day") : `${data.working_days_left} of ${data.working_days} working days left`
                : `${data.working_days} working day${data.working_days === 1 ? "" : "s"}`}
            </span>
          </span>
          <button type="button" className={arrow} aria-label="Later" disabled={!fresh || !data.next} onClick={() => setDay(data.next)}><ChevronRight size={18} aria-hidden /></button>
          {!data.running && <button type="button" onClick={() => setDay(null)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand-600 hover:bg-surface-2 dark:text-brand-300">Back to today</button>}
        </div>
        {data.can_set && (
          <button type="button" onClick={() => setEditing([])} disabled={!data.rows.length}
            className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">
            <Target size={16} aria-hidden /> Set targets
          </button>
        )}
      </section>

      {!listed.length ? (
        <section className="rounded-2xl border border-dashed border-subtle bg-surface-1 p-10 text-center">
          <Target className="mx-auto h-10 w-10 text-muted" aria-hidden />
          <p className="mt-3 text-base font-bold text-primary">
            {anySet ? view === "day" && !data.working_days ? "No target today: it is not a working day" : "No target in this period" : "No targets are set yet"}
          </p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-secondary">
            {anySet ? "Pick another period, or a longer one. A small monthly target, like 5, shows only by month."
              : data.can_set ? "Press Set targets, pick the TAs and type how many profiles they should send to RMG." : "RMG has not set your targets yet."}
          </p>
        </section>
      ) : (
        <>
          {data.whole_team && (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="The team together">
              {cols.map((f) => {
                const t = data.totals[f.key];
                const pct = Math.round(((t.actual || 0) / (t.target || 1)) * 100);
                return (
                  <li key={f.key} className="rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised" title={f.hint}>
                    <p className="text-sm font-semibold text-secondary">{f.label}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{t.actual}<span className="text-base font-bold text-muted"> of {t.target}</span></p>
                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden><span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, pct)}%` }} /></span>
                    <p className="mt-1.5 text-xs text-muted">{pct}% · {t.people} TA{t.people === 1 ? "" : "s"}</p>
                  </li>
                );
              })}
              {stand.map(({ k, n }) => {
                const Icon = STATE_LOOK[k].icon;
                return (
                  <li key={k} className="rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised">
                    <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${STATE_LOOK[k].text}`}><Icon size={14} aria-hidden /> {STATE_WORDS[k]}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{n}<span className="text-base font-bold text-muted"> TA{n === 1 ? "" : "s"}</span></p>
                  </li>
                );
              })}
            </ul>
          )}

          <section className="overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-2 text-left text-xs font-bold text-secondary">
                    <th className="sticky left-0 z-10 bg-surface-2 px-5 py-3">Recruiter</th>
                    {cols.map((f) => <th key={f.key} className="min-w-[9.5rem] px-4 py-3" title={f.hint}>{f.label}</th>)}
                    {data.can_set && <th className="px-4 py-3"><span className="sr-only">Change</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {listed.map((r) => (
                    <Fragment key={r.user_id}>
                      <tr className="border-t border-subtle align-top">
                        <td className="sticky left-0 z-10 bg-surface-1 px-5 py-3">
                          <button type="button" aria-expanded={open === r.user_id} disabled={!data.parts.length} onClick={() => setOpen(open === r.user_id ? null : r.user_id)}
                            className="flex items-start gap-1.5 text-left font-bold text-primary enabled:hover:text-brand-600">
                            {data.parts.length > 0 && <ChevronDown size={16} aria-hidden className={`mt-0.5 shrink-0 transition-transform ${open === r.user_id ? "" : "-rotate-90"}`} />}
                            <span className="whitespace-nowrap">{r.name}{cols.length > 1 && <span className="block text-xs font-normal text-muted">{r.done} of {r.with_target} reached{r.behind ? ` · ${r.behind} behind` : ""}</span>}</span>
                          </button>
                        </td>
                        {cols.map((f) => {
                          const c = r.figures[f.key];
                          return (
                            <td key={f.key} className="px-4 py-3">
                              {c.target == null ? <span className="text-xs text-muted"><b className="text-base tabular-nums text-secondary">{c.actual}</b> · no target</span> : (
                                <>
                                  <span className="flex items-baseline justify-between gap-2"><span className="whitespace-nowrap"><b className="text-lg tabular-nums text-primary">{c.actual}</b><span className="tabular-nums text-muted"> of {c.target}</span></span><StateWord p={c} /></span>
                                  <ProgressBar p={c} />
                                  {(c.to_go || c.since) ? <span className="mt-1 block text-xs text-muted">{c.to_go ? goLine(c) : ""}{c.since ? `${c.to_go ? " · " : ""}from ${c.since}` : ""}</span> : null}
                                </>
                              )}
                            </td>
                          );
                        })}
                        {data.can_set && (
                          <td className="px-4 py-3 text-right">
                            <button type="button" onClick={() => setEditing([r.user_id])} className="inline-flex items-center gap-1 rounded-full border border-subtle px-3 py-1.5 text-xs font-bold text-secondary hover:bg-surface-2"><PencilLine size={13} aria-hidden /> Change</button>
                          </td>
                        )}
                      </tr>
                      {open === r.user_id && data.parts.length > 0 && <PartsRow row={r} data={data} span={cols.length + (data.can_set ? 2 : 1)} />}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {data.whole_team && listed.length > 0 && without.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 text-sm text-secondary">
          <span className="font-semibold">No target in this period:</span>
          {without.map((r) => data.can_set
            ? <button key={r.user_id} type="button" onClick={() => setEditing([r.user_id])} className="rounded-full border border-dashed border-subtle px-3 py-1 font-semibold hover:bg-surface-2">{r.name} · set</button>
            : <span key={r.user_id} className="rounded-full bg-surface-2 px-3 py-1 font-semibold">{r.name}</span>)}
        </section>
      )}
      {anySet && <PlanTable board={data} rows={planned} onEdit={data.can_set ? (id) => setEditing([id]) : undefined} />}
      <p className="text-xs text-muted">
        Counted the same way as the Graph and Table views. Working days are Monday to Friday without company holidays; a recruiter&rsquo;s own leave is not taken off. &ldquo;Behind&rdquo; looks only at working days that are over, not today.
      </p>
      {editing && <SetTargets board={data} startWith={editing} onClose={() => setEditing(null)} onSaved={(m) => { setEditing(null); notify(m); again(); }} />}
    </div>
  );
}

/** One recruiter, day by day / week by week / month by month. */
function PartsRow({ row, data, span }: { row: Row; data: Board; span: number }) {
  const cols = targetedFigures(data).filter((f) => row.figures[f.key].target != null || row.figures[f.key].parts.some((p) => p.target != null));
  const by = data.view === "week" ? "Day by day" : data.view === "month" ? "Week by week" : "Month by month";
  return (
    <tr className="border-t border-subtle">
      <td colSpan={span} className="bg-surface-2 px-5 py-4">
        <p className="mb-2 text-sm font-bold text-primary">{row.name} · {by.toLowerCase()}</p>
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead><tr className="text-xs font-semibold text-muted"><th className="py-1 pr-6 text-left">Figure</th>
              {data.parts.map((p) => <th key={p.label} className={`min-w-[5.5rem] px-2 py-1 text-center ${p.running ? "font-extrabold text-primary" : ""}`}>{p.label}{p.running && data.view === "week" ? " · today" : ""}</th>)}</tr></thead>
            <tbody>
              {cols.map((f) => (
                <tr key={f.key} className="border-t border-subtle">
                  <th className="whitespace-nowrap py-2 pr-6 text-left font-semibold text-secondary">{f.label}</th>
                  {row.figures[f.key].parts.map((p, i) => {
                    const Icon = p.state ? STATE_LOOK[p.state].icon : null;
                    return (
                      <td key={i} className="px-2 py-2 text-center tabular-nums">
                        {data.parts[i].future ? <span className="text-muted">{p.target ?? "—"}</span> : p.target == null
                          ? <span className="text-muted">{data.parts[i].off && !p.actual ? "off" : p.actual}</span>
                          : <span className="inline-flex items-center gap-1 whitespace-nowrap" title={p.state ? STATE_WORDS[p.state] : ""}><b className="text-primary">{p.actual}</b><span className="text-muted">/ {p.target}</span>{Icon && <Icon size={12} className={STATE_LOOK[p.state!].text} aria-label={STATE_WORDS[p.state!]} />}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </td>
    </tr>
  );
}

/** What is set for this month and the months ahead, one line a TA. */
function PlanTable({ board, rows, onEdit }: { board: Board; rows: Row[]; onEdit?: (id: number) => void }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
      <header className="border-b border-subtle px-5 py-3.5">
        <h3 className="text-base font-bold text-primary">Targets for the coming months</h3>
        <p className="text-xs text-muted">Profiles to send to RMG in each month. A daily or weekly target is added up over the working days.</p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="bg-surface-2 text-xs font-bold text-secondary">
            <th className="sticky left-0 z-10 bg-surface-2 px-5 py-2.5 text-left">Recruiter</th>
            {board.months.map((m, i) => <th key={m.key} className="min-w-[5.5rem] whitespace-nowrap px-3 py-2.5 text-right">{m.label}{i === 0 && <span className="block font-normal text-muted">this month</span>}</th>)}
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user_id} className="border-t border-subtle">
                <th className="sticky left-0 z-10 whitespace-nowrap bg-surface-1 px-5 py-2.5 text-left font-bold text-primary">
                  {onEdit ? <button type="button" className="hover:text-brand-600" onClick={() => onEdit(r.user_id)}>{r.name}</button> : r.name}
                </th>
                {r.plan.map((m) => (
                  <td key={m.month} className="px-3 py-2.5 text-right tabular-nums" title={targetWords(m.targets[KEY])}>
                    {m.totals[KEY] != null ? <><b className="text-primary">{m.totals[KEY]}</b>{!m.targets[KEY]?.month && <span className="block whitespace-nowrap text-xs text-muted">{targetWords(m.targets[KEY])}</span>}</> : <span className="text-muted">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SetTargets({ board, startWith, onClose, onSaved }: { board: Board; startWith: number[]; onClose: () => void; onSaved: (message: string) => void }) {
  const months = board.months;
  const planOf = useCallback((id: number): (TargetNumbers | undefined)[] =>
    board.rows.find((r) => r.user_id === id)?.plan.map((m) => m.targets[KEY]) || [], [board.rows]);
  const [who, setWho] = useState<number[]>(startWith);
  const [range, setRange] = useState<Range>({ from: 0, to: null });
  const [each, setEach] = useState(false);
  const [every, setEvery] = useState<Draft>(() => draftOf(startWith.length === 1 ? planOf(startWith[0])[0] : null));
  /** Months with a number of their own; the others follow `every`. Keyed by place in `months`. */
  const [own, setOwn] = useState<Record<number, Draft>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");

  const last = range.to ?? range.from;
  const picked = months.slice(range.from, last + 1);
  const several = range.to != null && picked.length > 1;
  const perMonth = each && several;
  const rowOf = (i: number): Draft => (perMonth ? own[i] ?? every : every);

  /** One TA picked and nothing typed yet: show what they already have in those months. */
  const show = (ids: number[], r: Range) => {
    if (dirty) return;
    const plan = ids.length === 1 ? planOf(ids[0]) : [];
    const end = r.to ?? r.from;
    const differs = plan.slice(r.from, end + 1).some((t) => !sameTarget(t, plan[r.from]));
    setEvery(draftOf(plan[r.from]));
    setOwn(differs ? Object.fromEntries(plan.map((t, i) => [i, draftOf(t)])) : {});
    setEach(differs);
  };
  const pickWho = (ids: number[]) => { setWho(ids); show(ids, range); };
  const pickRange = (r: Range) => { setRange(r); show(who, r); };
  const typeEvery = (u: Unit, v: string) => { setEvery((d) => ({ ...d, [u]: v })); setOwn({}); setDirty(true); };
  const typeOwn = (i: number, u: Unit, v: string) => { setOwn((d) => ({ ...d, [i]: { ...rowOf(i), [u]: v } })); setDirty(true); };

  const rows = picked.map((m, n) => ({ m, i: range.from + n, ...parseDraft(rowOf(range.from + n)) }));
  const bad = rows.find((r) => r.problem);
  const empty = rows.every((r) => !Object.keys(r.target).length);
  const blank = rows.filter((r) => !Object.keys(r.target).length);
  const had = who.some((id) => planOf(id).slice(range.from, range.to == null ? undefined : last + 1).some((t) => t && Object.keys(t).length));
  const removing = empty && had;
  const names = board.rows.filter((r) => who.includes(r.user_id)).map((r) => r.name);
  const spanWords = range.to == null ? `from ${months[range.from].label}, until you change it` : `for ${rangeLabel(months[range.from], months[last])}`;
  const missing = !who.length ? "Pick at least one TA"
    : bad ? perMonth ? `${bad.m.label}: ${bad.problem}` : `${bad.problem![0].toUpperCase()}${bad.problem!.slice(1)}`
      : empty && !had ? "Type a target" : empty && !dirty ? "Nothing changed yet" : null;

  const save = async () => {
    if (busy || missing) return;
    setBusy(true);
    setFail("");
    try {
      const r = await crmPut(API, {
        user_ids: who, until_changed: range.to == null,
        months: rows.map((x) => ({ month: x.m.key, targets: Object.keys(x.target).length ? { [KEY]: x.target } : {} })),
      });
      onSaved(r.message || "Targets saved");
    } catch (e: any) {
      setFail(e?.message || "Could not save");
      setBusy(false);
    }
  };
  useCtrlEnter(save);

  const pill = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-bold ${on ? "border-brand-600 bg-brand-600 text-white" : "border-subtle text-secondary hover:bg-surface-2"}`;
  const quick = quickRanges(months);
  const onQuick = (r: Range) => r.from === range.from && r.to === range.to;
  /** After an end month they go back to what they had there. */
  const next = range.to != null ? months[last + 1] : undefined;
  const backTo = next && who.length === 1 ? targetWords(planOf(who[0])[last + 1]) : null;
  const box = (row: Draft, u: Unit, label: string, days: number[], type: (v: string) => void) => {
    const auto = row[u]?.trim() ? [] : [...new Set(days.map((d) => workedOut(row, u, d)))].filter((n): n is number => n != null);
    const hint = auto.length ? `= ${Math.min(...auto)}${auto.length > 1 ? `–${Math.max(...auto)}` : ""}` : "—";
    return <input inputMode="numeric" aria-label={label} value={row[u] || ""} placeholder={hint} onChange={(e) => type(e.target.value)}
      className={`${CONTROL} !h-11 !w-full min-w-0 !px-2 sm:!px-3 text-right text-lg font-bold tabular-nums placeholder:text-sm placeholder:font-normal`} />;
  };

  return (
    <Modal xl title="Set targets" onClose={onClose} dirty={dirty}
      hero={<DialogHero tone="indigo" icon={Target} eyebrow="Recruiter Productivity" title="Set targets"
        subtitle="How many profiles should a TA send to RMG?" />}
      footer={<DialogActions tone={removing ? "rose" : "indigo"} icon={Target} label={removing ? "Remove these targets" : who.length > 1 ? `Save for ${who.length} TAs` : "Save targets"}
        busy={busy} disabled={!!missing} onCancel={onClose} onConfirm={save} hint={missing || undefined} />}>
      <div className="space-y-4">
        <DialogFailure message={fail} />
        <DialogSection n={1} tone="indigo" title="Who" hint="Everyone picked gets the same targets." done={who.length > 0}>
          <div className="flex flex-wrap gap-2">
            {board.rows.length > 1 && <button type="button" aria-pressed={who.length === board.rows.length} className={pill(who.length === board.rows.length)}
              onClick={() => pickWho(who.length === board.rows.length ? [] : board.rows.map((r) => r.user_id))}>All TAs</button>}
            {board.rows.map((r) => {
              const on = who.includes(r.user_id);
              return <button key={r.user_id} type="button" aria-pressed={on} className={pill(on)} onClick={() => pickWho(on ? who.filter((i) => i !== r.user_id) : [...who, r.user_id])}>{r.name}</button>;
            })}
          </div>
        </DialogSection>

        <DialogSection n={2} tone="indigo" title="For which months" hint="Up to a year ahead. Months that are over keep the target they had." done>
          <div className="flex flex-wrap gap-2">
            {quick.map((q) => <button key={q.label} type="button" aria-pressed={onQuick(q.range)} className={pill(onQuick(q.range))} onClick={() => pickRange(q.range)}>{q.label}</button>)}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold text-secondary">From
              <select className={`${CONTROL} mt-1 block`} value={range.from}
                onChange={(e) => { const from = Number(e.target.value); pickRange({ from, to: range.to == null ? null : Math.max(from, range.to) }); }}>
                {months.map((m, i) => <option key={m.key} value={i}>{m.label}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-secondary">To
              <select className={`${CONTROL} mt-1 block`} value={range.to ?? ""} onChange={(e) => pickRange({ from: range.from, to: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">Until I change it</option>
                {months.map((m, i) => i >= range.from && <option key={m.key} value={i}>{m.label}</option>)}
              </select>
            </label>
            <p className="pb-2.5 text-sm text-secondary">
              <b className="text-primary">{range.to == null ? `From ${months[range.from].label}` : `${picked.length} month${picked.length === 1 ? "" : "s"}`}</b>
              {next ? ` · from ${next.label}: ${backTo ?? "what each TA has now"}` : ""}
            </p>
          </div>
        </DialogSection>

        <DialogSection n={3} tone="indigo" title="Profiles sent to RMG" hint="One box is enough. Orbit works out the others." done={!empty && !bad}>
          {several && (
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Same or different target">
              <button type="button" aria-pressed={!each} className={pill(!each)} onClick={() => setEach(false)}>Same target every month</button>
              <button type="button" aria-pressed={each} className={pill(each)} onClick={() => setEach(true)}>Different for each month</button>
            </div>
          )}
          {!perMonth ? (
            <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
              {UNITS.map((u) => (
                <div key={u}>
                  <span className="mb-1 block text-xs font-semibold text-secondary">{UNIT_WORDS[u]}</span>
                  {box(every, u, `Profiles sent to RMG, ${UNIT_WORDS[u].toLowerCase()}`, picked.map((m) => m.days), (v) => typeEvery(u, v))}
                </div>
              ))}
            </div>
          ) : (
            <table className="w-full table-fixed text-sm sm:max-w-2xl">
              <thead className="text-xs font-semibold text-muted"><tr><th className="w-24 py-1.5 text-left sm:w-36">Month</th>{UNITS.map((u) => <th key={u} className="px-1.5 text-right">{UNIT_WORDS[u]}</th>)}</tr></thead>
              <tbody>
                {rows.map(({ m, i }) => (
                  <tr key={m.key} className="border-t border-subtle">
                    <th className="w-24 py-2 pr-2 text-left sm:w-36"><span className="block whitespace-nowrap font-bold text-primary">{m.label}</span><span className="text-xs font-normal text-muted">{m.days} working days</span></th>
                    {UNITS.map((u) => <td key={u} className="px-1.5 py-1.5">{box(rowOf(i), u, `${m.label}, ${UNIT_WORDS[u].toLowerCase()}`, [m.days], (v) => typeOwn(i, u, v))}</td>)}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-subtle"><th className="py-2.5 text-left font-semibold text-secondary">All {picked.length} months</th>
                <td colSpan={3} className="px-1.5 text-right text-lg font-extrabold tabular-nums text-primary">{rows.reduce((n, { m, i }) => n + (monthTotal(rowOf(i), m.days) || 0), 0) || "—"}</td></tr></tfoot>
            </table>
          )}
          <p className="mt-3 text-xs text-muted">&ldquo;= 50&rdquo; is what a blank box will mean, from the working days (Monday to Friday, without company holidays).</p>
        </DialogSection>

        <WhatHappens tone={removing ? "rose" : "indigo"} items={[
          { icon: CalendarDays, text: `${removing ? "The target is removed" : "The target counts"} ${spanWords}.` },
          ...(blank.length && !empty ? [{ icon: AlertTriangle, text: `No target in ${blank.map((r) => r.m.label).join(", ")}: these are blank.` }] : []),
          { icon: UserRound, text: `${names.length > 2 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(" and ") || "The TA"} see${names.length < 2 ? "s" : ""} it on their Dashboard and ${names.length < 2 ? "is" : "are"} told in Orbit.` },
          { icon: History, text: had ? `This replaces what they have ${range.to == null ? "from that month on" : "in those months"}.` : "You can change it any time." },
          { icon: BellRing, text: "Orbit counts the profiles sent to RMG by itself. Nobody types it." },
        ]} />
      </div>
    </Modal>
  );
}
