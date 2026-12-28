/** Reports ▸ RMG Productivity (24 Dec 2026) — RMG · Admin · CEO only.
 *
 * The RMG's "Monthly Status & Progress Report" sheet, counted by Orbit. One
 * month at a time, the whole team or one person, two views of the SAME figures
 * (`?sub=graph|table`). Every number opens the names it was counted from; what
 * RMG typed is always shown apart ("15 in Orbit + 25 added by …"); a month
 * Orbit has no record of is a dash, never 0. All counting is the server's.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowRight, BarChart3, BellRing, Briefcase, CheckCircle2, ChevronLeft, ChevronRight, Download, Filter,
  Handshake, Info, LineChart, MessageSquareText, PencilLine, Sparkles, Table2, Target, ThumbsDown, Trophy, UserRound, UserRoundCog, Users, UsersRound, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { authFetch } from "../../../api/client";
import { crmGet, qs } from "../../api";
import { CrmLink } from "../../router";
import { useMe } from "../../CrmApp";
import { usePageTab } from "../../lib/pageState";
import { useDataChanged } from "../../lib/useDataChanged";
import { tooltipStyle } from "../../components/controlTower";
import { ErrorBox, useToast } from "../../components/ui";
import { AddMyNumbers, BehindTheNumber } from "./RmgProductivityDialogs";
import { ManageNames } from "./RmgProductivityNames";
import { changeText, funnelOf, madeOf, moveTone, notesFor, peopleShown, shiftMonth, show, sinceText, whyBlank } from "./rmgProductivityModel";
import type { Ask, Attention, Metric, Person, Ratio, Report, Scope } from "./rmgProductivityModel";

const API = "/api/reports/rmg-productivity";
const TEAM_HEADLINES = ["screened", "submitted", "selected", "onboarded", "open_end", "bench"];
const PERSON_HEADLINES = ["screened", "interviews", "submitted", "shortlisted", "selected", "onboarded"];
type ViewKey = "graph" | "table";
type Open = (metric: string, scope?: Scope) => void;

/* ------------------------------------------------------------------ look (same in day and night) */
const HERO_BG = "linear-gradient(118deg,#0c1e3e 0%,#1d4ed8 42%,#0e7490 76%,#0f766e 100%)";
const INK = "#1e3a8a";
const SOFT = "#cfe3ff";
const GLASS = "rgba(255,255,255,0.12)";
const LINE = "inset 0 0 0 1px rgba(255,255,255,0.22)";
/** The opened list is drawn by Windows, not by this page: both its colours must be given. */
const HERO_OPTION = { background: "#ffffff", color: "#0f172a" };
const AVATARS = [
  "linear-gradient(135deg,#2563eb,#0e7490)", "linear-gradient(135deg,#0d9488,#15803d)", "linear-gradient(135deg,#d97706,#c2410c)",
  "linear-gradient(135deg,#7e22ce,#4338ca)", "linear-gradient(135deg,#be123c,#a21caf)", "linear-gradient(135deg,#0369a1,#4338ca)",
];
/** Checked for colour-blind readers on both surfaces, always in this order. */
const SERIES = ["#3b82f6", "#d97706", "#0d9488"];
const MOVE = {
  better: "text-emerald-700 dark:text-emerald-300", worse: "text-rose-700 dark:text-rose-300", same: "text-muted",
} as const;

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
const monthName = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const dayName = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Avatar({ name, id, size = 40 }: { name: string; id: number; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-[#fff] shadow-raised" aria-hidden
      style={{ width: size, height: size, background: AVATARS[Math.abs(id) % AVATARS.length], fontSize: Math.round(size * 0.36) }}>
      {initials(name)}
    </span>
  );
}

/** A month still running against a whole one is not "worse": no red or green. */
const toneOf = (m: Metric, running: boolean): Metric["good"] => (running && m.rule === "sum" ? "flat" : m.good);
const nameOf = (m: Metric, running: boolean) => (running && m.key === "open_end" ? "Open positions today" : m.label);

function Card({ icon: Icon, accent, title, hint, action, children, className = "" }: {
  icon: LucideIcon; accent: string; title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised ${className}`}>
      <header className="flex flex-wrap items-center gap-3 border-b border-subtle px-5 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-raised" style={{ background: accent }}>
          <Icon size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-primary">{title}</h3>
          {hint && <p className="text-xs leading-snug text-muted">{hint}</p>}
        </div>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Move({ good, change, unit, className = "" }: { good: Metric["good"]; change: number | null; unit?: string | null; className?: string }) {
  if (change == null) return <span className={`text-muted ${className}`}>—</span>;
  const tone = moveTone(good, change);
  return <span className={`whitespace-nowrap font-semibold tabular-nums ${MOVE[tone]} ${className}`}>{change > 0 ? "▲ " : change < 0 ? "▼ " : ""}{changeText(change, unit)}</span>;
}

/** A figure that opens its list. A dash says why it is a dash. */
function Num({ m, open, className = "" }: { m: Metric; open: Open; className?: string }) {
  if (m.value == null) return <span className={`text-muted ${className}`} title={whyBlank(m)}>—</span>;
  return (
    <button type="button" onClick={() => open(m.key)} title={`${m.hint} Click to see the list.`}
      className={`rounded tabular-nums underline decoration-dotted decoration-1 underline-offset-4 hover:text-brand-600 dark:hover:text-brand-300 ${className}`}>
      {show(m.value, m.unit)}
    </button>
  );
}

const Blank = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl border border-dashed border-subtle px-4 py-6 text-center text-sm text-muted">{children}</p>
);

/* ------------------------------------------------------------------ page */

export function RmgProductivity() {
  const me = useMe();
  const [toast, showToast] = useToast();
  const [view, setView] = usePageTab<ViewKey>("sub", "graph", ["graph", "table"]);
  const [month, setMonth] = useState("");          // "" = the server's this month
  const [person, setPerson] = useState<number | null>(null);
  const [data, setData] = useState<Report | null>(null);
  const [todo, setTodo] = useState<Attention[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [adding, setAdding] = useState(false);
  const [naming, setNaming] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = qs({ month: month || undefined, person_id: person ?? undefined });
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    crmGet<Report>(`${API}${query}`)
      .then((r) => { if (alive) { setData(r.data); setLoading(false); } })
      .catch((e) => { if (alive) { setError(e?.message || "Could not load the report"); setLoading(false); } });
    return () => { alive = false; };
  }, [query, tick]);
  useEffect(() => {
    let alive = true;
    crmGet<Attention[]>(`${API}/attention`).then((r) => alive && setTodo(r.data || [])).catch(() => alive && setTodo([]));
    return () => { alive = false; };
  }, [tick]);
  useDataChanged(useCallback(() => setTick((t) => t + 1), []), 0);

  const open = useCallback<Open>((metric, scope = "month") => setAsk({ metric, scope }), []);
  const by = useMemo(() => Object.fromEntries((data?.metrics || []).map((m) => [m.key, m])) as Record<string, Metric>, [data]);

  const shown = data?.month || month;
  const atLatest = !!data && data.month >= data.current_month;
  const go = (step: number) => shown && setMonth(shiftMonth(shown, step));
  const canAdd = data?.can_add_for || [];
  const addFor = person && canAdd.includes(person) ? person : canAdd.includes(me.id) ? me.id : canAdd[0];

  const download = async () => {
    setExporting(true);
    try {
      const res = await authFetch(`${API}/export.xlsx${query}`);
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = href;
      a.download = `RMG-Productivity-${shown}${data?.person ? `-${data.person.replace(/\s+/g, "-")}` : ""}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      showToast("Excel downloaded");
    } catch (e: any) {
      showToast(e?.message || "Download failed", "err");
    } finally {
      setExporting(false);
    }
  };

  const heroBtn = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-60";
  const heroField = "h-9 rounded-full px-3 text-sm font-semibold text-[#fff] outline-none focus-visible:ring-2 focus-visible:ring-[#fff]";

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <section className="relative overflow-hidden rounded-2xl p-5 text-[#fff] shadow-overlay sm:p-6" style={{ background: HERO_BG }}>
        <span className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: GLASS, boxShadow: LINE }}><Target size={24} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{data?.person || "RMG productivity"}</h2>
            <p className="text-sm" style={{ color: SOFT }}>
              {data ? `${data.person ? "" : "Whole team · "}${monthName(data.month)}${data.running ? ` · so far, up to ${dayName(data.as_of)}` : ""}` : "Loading…"}
            </p>
          </div>
          <div className="inline-flex rounded-full p-1" style={{ background: GLASS, boxShadow: LINE }} role="tablist" aria-label="View">
            {([["graph", "Graph view", BarChart3], ["table", "Table view", Table2]] as const).map(([k, l, Icon]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition-colors"
                style={view === k ? { background: "#fff", color: INK } : { color: "#fff" }}><Icon size={15} aria-hidden /> {l}</button>
            ))}
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1" role="group" aria-label="Month">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full" style={{ background: GLASS, boxShadow: LINE }} onClick={() => go(-1)} aria-label="Month before"><ChevronLeft size={17} /></button>
            <input type="month" aria-label="Month" className={`${heroField} [color-scheme:dark]`} style={{ background: GLASS, boxShadow: LINE }} value={shown} max={data?.current_month}
              onChange={(e) => { const v = e.target.value; if (/^\d{4}-\d{2}$/.test(v) && (!data || v <= data.current_month)) setMonth(v); }} />
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-40" style={{ background: GLASS, boxShadow: LINE }} disabled={atLatest || !shown} onClick={() => go(1)} aria-label="Month after"><ChevronRight size={17} /></button>
          </div>
          <select aria-label="Person" className={`${heroField} max-w-[15rem] [color-scheme:light]`} style={{ background: GLASS, boxShadow: LINE }} value={person ?? ""} onChange={(e) => setPerson(e.target.value ? Number(e.target.value) : null)}>
            <option value="" style={HERO_OPTION}>Whole RMG team</option>
            {(data?.people || []).map((p) => <option key={p.user_id} value={p.user_id} style={HERO_OPTION}>{p.name}{p.is_rmg ? "" : " (not in RMG)"}</option>)}
            {person && !data?.people.some((p) => p.user_id === person) && <option value={person} style={HERO_OPTION}>{data?.person || "Selected person"}</option>}
          </select>
          {data?.can_manage_names && (
            <button type="button" onClick={() => setNaming(true)} title="Choose whose names are in this report (Admin and CEO only)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold" style={{ background: GLASS, boxShadow: LINE }}>
              <UserRoundCog size={15} aria-hidden /> Manage names
            </button>
          )}
          {person && (
            <button type="button" onClick={() => setPerson(null)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold" style={{ background: "#fff", color: INK }}>
              Back to the team <X size={13} aria-hidden />
            </button>
          )}
          <span className="flex-1" />
          {canAdd.length > 0 && (
            <button type="button" className={heroBtn} style={{ background: "#fff", color: INK }} onClick={() => setAdding(true)}><PencilLine size={15} aria-hidden /> Add my numbers</button>
          )}
          <button type="button" className={heroBtn} style={{ background: GLASS, boxShadow: LINE }} onClick={download} disabled={exporting || !data}>
            <Download size={15} aria-hidden /> {exporting ? "Preparing…" : "Excel"}
          </button>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {(person ? PERSON_HEADLINES : TEAM_HEADLINES).map((k) => {
            const m = by[k];
            return (
              <button key={k} type="button" disabled={!m || m.value == null} onClick={() => open(k)} title={m?.hint}
                className="rounded-2xl p-4 text-left transition-transform duration-micro enabled:hover:-translate-y-0.5" style={{ background: GLASS, boxShadow: LINE }}>
                <div className="text-xs font-bold leading-snug" style={{ color: SOFT }}>{m ? nameOf(m, !!data?.running) : "…"}</div>
                <div className="mt-1 text-3xl font-extrabold tabular-nums">{m ? show(m.value) : "…"}</div>
                <div className="mt-0.5 text-xs" style={{ color: SOFT }}>
                  {!m ? "" : m.value == null ? whyBlank(m) : `${changeText(m.change)} against ${data?.previous_label}`}
                </div>
              </button>
            );
          })}
        </div>
        <p className="relative mt-3 text-xs" style={{ color: SOFT }}>
          Click any number to see the names behind it.{data?.running && ` ${data.label} is still running, so it is compared with the whole of ${data.previous_label}.`}
        </p>
      </section>

      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />
        : !data ? (
          <div className="grid gap-5 xl:grid-cols-2" aria-busy="true" aria-label="Loading">{[0, 1].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl border border-subtle bg-surface-2" />)}</div>
        ) : (
          <div className={`space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {data.running && <ActionNow todo={todo} by={by} open={open} />}
            {view === "graph" ? <GraphView data={data} by={by} open={open} person={person} setPerson={setPerson} onAdd={canAdd.length ? () => setAdding(true) : undefined} />
              : <TableView data={data} open={open} person={person} setPerson={setPerson} onAdd={canAdd.length ? () => setAdding(true) : undefined} />}
          </div>
        )}

      {ask && data && <BehindTheNumber ask={ask} month={data.month} personId={data.person_id} personName={data.person} onClose={() => setAsk(null)} />}
      {naming && (
        <ManageNames onClose={() => setNaming(false)}
          onSaved={(msg, hidden) => {
            setNaming(false);
            if (person && hidden.includes(person)) setPerson(null);
            showToast(msg);
            setTick((t) => t + 1);
          }} />
      )}
      {adding && data && addFor != null && (
        <AddMyNumbers month={data.month} label={data.label} people={data.people} canAddFor={canAdd} startWith={addFor} onClose={() => setAdding(false)}
          onSaved={(msg) => { setAdding(false); showToast(msg); setTick((t) => t + 1); }} />
      )}
      {toast}
    </div>
  );
}

/* ------------------------------------------------------------------ needs action now */

function ActionNow({ todo, by, open }: { todo: Attention[]; by: Record<string, Metric>; open: Open }) {
  const waiting = todo.filter((t) => t.count > 0);
  const people = [by.bench_long, by.ending].filter((m) => m && m.value) as Metric[];
  const cls = "group flex w-full items-center gap-3 rounded-xl border border-subtle bg-surface-1 px-3.5 py-3 text-left transition-shadow hover:shadow-raised";
  const inside = (n: React.ReactNode, label: string) => (
    <>
      <span className="min-w-[2.25rem] text-2xl font-extrabold tabular-nums text-primary">{n}</span>
      <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-secondary">{label}</span>
      <ArrowRight size={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
    </>
  );
  return (
    <Card icon={BellRing} accent="linear-gradient(135deg,#d97706,#c2410c)" title="Needs action now" hint="As of today, for the whole team. Click to open the work.">
      {waiting.length + people.length === 0 ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-secondary"><CheckCircle2 size={18} className="text-emerald-600" aria-hidden /> Nothing is waiting.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {waiting.map((t) => <li key={t.key}><CrmLink to={t.path} className={cls} title={t.hint}>{inside(t.count, t.label)}</CrmLink></li>)}
          {people.map((m) => <li key={m.key}><button type="button" className={cls} title={m.hint} onClick={() => open(m.key)}>{inside(show(m.value), m.label)}</button></li>)}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ graph view */

const TRENDS = [
  { key: "hiring", label: "Hiring", series: [["submitted", "Submitted"], ["selected", "Selected"], ["onboarded", "Onboarded"]] },
  { key: "customer", label: "Screening & customer", series: [["screened", "Screened"], ["shortlisted", "Shortlisted by customer"], ["customer_interviews", "Customer interviews"]] },
  { key: "people", label: "Deployed & bench", series: [["deployed", "Deployed"], ["bench", "Bench"]] },
] as const;

function RatioRing({ r, running }: { r: Ratio; running: boolean }) {
  const size = 84, rad = 36, c = 2 * Math.PI * rad;
  const share = Math.max(0, Math.min(100, r.value ?? 0)) / 100;
  return (
    <div className="flex items-center gap-3">
      <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle cx={42} cy={42} r={rad} fill="none" strokeWidth={8} stroke="rgba(100,116,139,0.22)" />
          {r.value != null && r.value > 0 && <circle cx={42} cy={42} r={rad} fill="none" strokeWidth={8} stroke={SERIES[0]} strokeLinecap="round" strokeDasharray={`${c * share} ${c}`} />}
        </svg>
        <b className="absolute text-base font-extrabold tabular-nums text-primary">{show(r.value, "%")}</b>
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug text-primary">{r.label}</p>
        <p className="text-xs text-muted">{r.of[0] ?? "—"} of {r.of[1] ?? "—"}</p>
        <Move good={running ? "flat" : "up"} change={r.change} unit="%" className="text-xs" />
      </div>
    </div>
  );
}

function GraphView({ data, by, open, person, setPerson, onAdd }: {
  data: Report; by: Record<string, Metric>; open: Open; person: number | null; setPerson: (id: number | null) => void; onAdd?: () => void;
}) {
  const [trend, setTrend] = useState<(typeof TRENDS)[number]["key"]>("hiring");
  const steps = funnelOf(data.metrics);
  const t = TRENDS.find((x) => x.key === trend)!;
  const gaps = data.trend.filter((r) => t.series.some(([k]) => r[k] == null)).map((r) => r.label);
  const notes = notesFor(data);
  const top = Math.max(...data.reasons.items.map((x) => x.count), 1);
  const deployed = by.deployed?.value, bench = by.bench?.value;

  return (
    <>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <Card icon={Filter} accent="linear-gradient(135deg,#2563eb,#0e7490)" title="From screening to joining" hint="What happened in this month, step by step.">
          <ol className="space-y-1.5">
            {steps.map(({ metric: m, width, ofPrev, prevLabel }, i) => (
              <li key={m.key}>
                <button type="button" disabled={m.value == null} onClick={() => open(m.key)} title={m.hint}
                  className="grid w-full grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-1 sm:grid-cols-[minmax(0,12.5rem)_minmax(0,1fr)_4.5rem] text-left transition-colors enabled:hover:bg-surface-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-2 text-[11px] font-bold text-secondary">{i + 1}</span>
                    <span className="min-w-0 text-sm font-semibold leading-tight text-primary">{m.label}
                      {madeOf(m) && <span className="block text-[11px] font-normal text-muted">{madeOf(m)}</span>}</span>
                  </span>
                  <span className="order-last col-span-2 flex min-w-0 items-center gap-2.5 sm:order-none sm:col-span-1">
                    <span className="h-8 rounded-r-[4px]" style={{ width: `${Math.max(width * 0.85, m.value ? 1.5 : 0.5)}%`, background: m.value ? SERIES[0] : "rgba(100,116,139,0.4)" }} aria-hidden />
                    <b className="text-lg tabular-nums text-primary">{show(m.value)}</b>
                  </span>
                  <span className="text-right text-xs leading-tight text-muted" title={prevLabel ? `Against ${prevLabel}` : undefined}>
                    {i === 0 ? "" : ofPrev == null ? "—" : <><b className="block text-sm tabular-nums text-secondary">{ofPrev}%</b>of step {i}</>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs leading-snug text-muted">Each step counts what happened in this month. A profile screened last month and submitted now counts only under submitted, so a step can be more than 100% of the one before.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {[by.rejected, by.dropouts].filter(Boolean).map((m) => (
              <li key={m.key} className="flex items-center gap-3 rounded-xl border border-subtle px-3.5 py-2.5">
                <span className="min-w-0 flex-1 text-sm font-semibold text-primary">{m.label}</span>
                <Move good={toneOf(m, data.running)} change={m.change} className="text-xs" />
                <Num m={m} open={open} className="text-xl font-extrabold text-primary" />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-5">
          <Card icon={Target} accent="linear-gradient(135deg,#0d9488,#15803d)" title="Success rates" hint={`Change is against ${data.previous_label}.`}>
            <div className="grid gap-5 sm:grid-cols-3">{data.ratios.map((r) => <RatioRing key={r.key} r={r} running={data.running} />)}</div>
          </Card>
          <Card icon={Briefcase} accent="linear-gradient(135deg,#4338ca,#7e22ce)" title="Positions" hint={`Counted in openings: a position for 5 people counts 5.${person ? " For one person: the positions they approved, and the ones they worked on." : ""}`}>
            <ul className="divide-y divide-[color:var(--border-subtle)]">
              {data.metrics.filter((m) => m.section === "positions").map((m) => (
                <li key={m.key} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1 text-sm font-semibold text-primary">{nameOf(m, data.running)}<span className="block text-xs font-normal text-muted">{m.sub || whyBlank(m)}</span></span>
                  <Move good={toneOf(m, data.running)} change={m.change} className="text-xs" />
                  <Num m={m} open={open} className="w-14 text-right text-xl font-extrabold text-primary" />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card icon={LineChart} accent="linear-gradient(135deg,#0369a1,#4338ca)" title="Last 12 months" hint={`${data.trend[0]?.label} to ${data.label}${data.running ? " (this month so far)" : ""}`}
        action={(
          <div className="inline-flex flex-wrap rounded-full bg-surface-2 p-1" role="group" aria-label="What to show">
            {TRENDS.map((x) => (
              <button key={x.key} type="button" aria-pressed={trend === x.key} onClick={() => setTrend(x.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${trend === x.key ? "bg-brand-600 text-[#fff]" : "text-secondary hover:text-primary"}`}>{x.label}</button>
            ))}
          </div>
        )}>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.trend} margin={{ top: 18, right: 8, left: -14, bottom: 0 }} barGap={2} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={{ stroke: "var(--border-subtle)" }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(100,116,139,0.12)" }} formatter={(v: any, n: any) => [v == null ? "No record" : show(Number(v)), n]} />
              <Legend iconType="square" iconSize={10} formatter={(v) => <span className="text-xs font-semibold text-secondary">{v}</span>} />
              {t.series.map(([k, label], i) => (
                <Bar key={k} dataKey={k} name={label} fill={SERIES[i]} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  <LabelList dataKey={k} position="top" className="hidden md:block" style={{ fontSize: 10, fill: "var(--text-secondary)" }} formatter={(v: any) => (v ? v : "")} />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        {gaps.length > 0 && <p className="mt-2 text-xs text-muted">No bar for {gaps.length > 2 ? `${gaps[0]} to ${gaps[gaps.length - 1]}` : gaps.join(" and ")}: Orbit has no record of those months.</p>}
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card icon={UsersRound} accent="linear-gradient(135deg,#0e7490,#0d9488)" title="Resources" hint={`On ${dayName(data.as_of)}, whole team.`}>
          {deployed != null && bench != null && deployed + bench > 0 && (
            <>
              <div className="flex h-9 gap-[2px]" role="img" aria-label={`${deployed} deployed, ${bench} on the bench`}>
                <button type="button" onClick={() => open("deployed")} aria-label="Deployed list" className="rounded-l-[4px]" style={{ width: `${(deployed / (deployed + bench)) * 100}%`, background: SERIES[0] }} />
                <button type="button" onClick={() => open("bench")} aria-label="Bench list" className="rounded-r-[4px]" style={{ width: `${(bench / (deployed + bench)) * 100}%`, background: SERIES[1] }} />
              </div>
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-secondary">
                <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[0] }} aria-hidden /> Deployed <b className="text-primary">{deployed}</b> ({Math.round((deployed / (deployed + bench)) * 100)}%)</span>
                <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[1] }} aria-hidden /> Bench <b className="text-primary">{bench}</b></span>
              </p>
            </>
          )}
          <ul className="mt-3 divide-y divide-[color:var(--border-subtle)] border-t border-subtle">
            {["bench_long", "ending", "exits", "days_to_submit", "days_to_fill"].map((k) => by[k]).filter(Boolean).map((m) => (
              <li key={m.key} className="flex items-center gap-3 py-2 last:pb-0">
                <span className="min-w-0 flex-1 text-sm font-semibold text-primary">{m.label}{(m.sub || m.value == null) && <span className="block text-xs font-normal text-muted">{m.sub || whyBlank(m)}</span>}</span>
                <Move good={toneOf(m, data.running)} change={m.change} className="text-xs" />
                <Num m={m} open={open} className="min-w-[3.5rem] text-right text-lg font-extrabold text-primary" />
              </li>
            ))}
          </ul>
        </Card>

        <Card icon={ThumbsDown} accent="linear-gradient(135deg,#be123c,#a21caf)" title="Why profiles were rejected" hint="Grouped from the reason written in Orbit at each rejection."
          action={data.reasons.total > 0 ? <button type="button" onClick={() => open("rejected")} className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold text-secondary ring-1 ring-inset ring-subtle hover:text-primary">See all {data.reasons.total}</button> : undefined}>
          {data.reasons.total === 0 ? <Blank>{by.rejected?.value == null ? "Orbit has no record for this month." : "No profile was rejected in this month."}</Blank> : (
            <>
              <p className="mb-3 text-xs text-secondary">Rejected by: {Object.entries(data.reasons.sides).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join(" · ")}</p>
              <ul className="space-y-2.5">
                {data.reasons.items.map((x) => (
                  <li key={x.reason} title={Object.entries(x.sides).map(([s, n]) => `${s} ${n}`).join(" · ")}>
                    <div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-semibold text-primary">{x.reason}</span><span className="tabular-nums text-secondary"><b className="text-primary">{x.count}</b> · {show(x.share, "%")}</span></div>
                    <div className="h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full" style={{ width: `${Math.max((x.count / top) * 100, 1.5)}%`, background: ["Other", "No reason written"].includes(x.reason) ? "#94a3b8" : "#e11d48" }} /></div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      {notes.length > 0 && (
        <Card icon={Sparkles} accent="linear-gradient(135deg,#7e22ce,#be185d)" title="Worth a look" hint="Read from the figures of this month.">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {notes.map((n) => {
              const Icon = n.tone === "good" ? Trophy : AlertTriangle;
              return (
                <li key={n.metric + n.text}>
                  <button type="button" onClick={() => open(n.metric)} className="flex h-full w-full items-start gap-3 rounded-xl border border-subtle p-3.5 text-left transition-shadow hover:shadow-raised">
                    <Icon size={18} className={`mt-0.5 shrink-0 ${n.tone === "good" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`} aria-hidden />
                    <span className="text-sm leading-snug text-primary"><b className="mr-1.5">{n.tone === "good" ? "Going well." : "Check this."}</b>{n.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <PeopleCards people={data.people} person={person} setPerson={setPerson} by={by} label={data.label} />
      <CustomersAndNotes data={data} by={by} open={open} onAdd={onAdd} />
    </>
  );
}

function PeopleCards({ people, person, setPerson, by, label }: { people: Person[]; person: number | null; setPerson: (id: number | null) => void; by: Record<string, Metric>; label: string }) {
  const top = Math.max(...people.map((p) => p.figures.screened || 0), 1);
  const listed = person ? people.filter((p) => p.user_id === person) : peopleShown(people);
  if (!listed.length) return null;
  return (
    <Card icon={Users} accent="linear-gradient(135deg,#d97706,#be123c)" title={person ? "This person" : "Who did what"}
      hint="A profile belongs to the person who screened it. Interviews belong to the person who took them. Click a card to see one person.">
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {listed.map((p) => (
          <li key={p.user_id}>
            <button type="button" aria-pressed={person === p.user_id} onClick={() => setPerson(person === p.user_id ? null : p.user_id)}
              className={`h-full w-full rounded-2xl border p-4 text-left transition-shadow hover:shadow-raised ${person === p.user_id ? "border-brand-500 bg-brand-50 dark:bg-brand-900/40" : "border-subtle"}`}>
              <span className="flex items-center gap-3">
                <Avatar name={p.name} id={p.user_id} size={44} />
                <span className="min-w-0 flex-1"><b className="block truncate text-base text-primary">{p.name}</b><span className="text-xs text-muted">{p.is_rmg ? "RMG" : "Not in the RMG role"} · {label}</span></span>
              </span>
              <span className="mt-3 block h-2 rounded-full bg-surface-2"><span className="block h-2 rounded-full" style={{ width: `${((p.figures.screened || 0) / top) * 100}%`, background: SERIES[0] }} /></span>
              <span className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3">
                {(["screened", "interviews", "submitted", "shortlisted", "selected", "onboarded"] as const).map((k) => (
                  <span key={k} title={by[k]?.hint}><b className="block text-xl font-extrabold tabular-nums text-primary">{show(p.figures[k])}</b>
                    <span className="block text-[11px] leading-tight text-secondary">{{ screened: "Screened", interviews: "Interviews taken", submitted: "Submitted", shortlisted: "Customer shortlisted", selected: "Selected", onboarded: "Onboarded" }[k]}</span></span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ReviewNotes({ data, onAdd }: { data: Report; onAdd?: () => void }) {
  const withNotes = data.entries.filter((e) => Object.keys(e.notes).length);
  return (
    <Card icon={MessageSquareText} accent="linear-gradient(135deg,#4338ca,#0369a1)" title="Notes for the review"
      action={onAdd && <button type="button" onClick={onAdd} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold text-secondary ring-1 ring-inset ring-subtle hover:text-primary"><PencilLine size={13} aria-hidden /> Write</button>}>
      {withNotes.length === 0 ? <Blank>No notes for {data.label} yet.</Blank> : (
        <div className="space-y-5">
          {withNotes.map((e) => (
            <article key={e.user_id}>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-primary"><Avatar name={e.name} id={e.user_id} size={26} /> {e.name}</p>
              <dl className="grid gap-3 md:grid-cols-2">
                {data.note_fields.filter((f) => e.notes[f.key]).map((f) => (
                  <div key={f.key} className="rounded-xl bg-surface-2 p-3"><dt className="text-xs font-bold text-secondary">{f.label}</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-primary">{e.notes[f.key]}</dd></div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      )}
    </Card>
  );
}

function CustomersAndNotes({ data, by, open, onAdd }: { data: Report; by: Record<string, Metric>; open: Open; onAdd?: () => void }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card icon={Handshake} accent="linear-gradient(135deg,#15803d,#0d9488)" title="Customers" hint="Visits, meetings and escalations are typed by RMG.">
        <ul className="divide-y divide-[color:var(--border-subtle)]">
          {["visits", "meetings", "new_customers", "escalations"].map((k) => by[k]).filter(Boolean).map((m) => (
            <li key={m.key} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0 flex-1 text-sm font-semibold text-primary">{m.label}<span className="block text-xs font-normal text-muted">{madeOf(m) || m.sub || (m.manual ? "Typed by RMG" : "From Orbit")}</span></span>
              <Num m={m} open={open} className="text-xl font-extrabold text-primary" />
            </li>
          ))}
        </ul>
      </Card>
      <ReviewNotes data={data} onAdd={onAdd} />
    </div>
  );
}

/* ------------------------------------------------------------------ table view */

function TableView({ data, open, person, setPerson, onAdd }: { data: Report; open: Open; person: number | null; setPerson: (id: number | null) => void; onAdd?: () => void }) {
  const by = Object.fromEntries(data.metrics.map((m) => [m.key, m])) as Record<string, Metric>;
  const [how, setHow] = useState(false);
  const starts = sinceText(data);
  const cell = (m: Metric, scope: Scope, v: number | null) => v == null
    ? <span className="text-muted" title={scope === "month" ? whyBlank(m) : "Orbit has no record of it"}>—</span>
    : <button type="button" onClick={() => open(m.key, scope)} title="See the list" className="rounded tabular-nums underline decoration-dotted decoration-1 underline-offset-4 hover:text-brand-600 dark:hover:text-brand-300">{show(v, m.unit)}</button>;
  const PERSON_COLS = ["screened", "interviews", "submitted", "shortlisted", "customer_interviews", "selected", "offers", "onboarded", "rejected", "visits", "meetings", "escalations"];
  const peak = Object.fromEntries(PERSON_COLS.map((k) => [k, Math.max(...data.people.map((p) => p.figures[k] || 0), 1)]));

  return (
    <>
      <Card icon={Table2} accent="linear-gradient(135deg,#1d4ed8,#0e7490)" title="Monthly status and progress" hint="The same rows as the RMG's monthly sheet. Click any number to see its list."
        action={<label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-secondary"><input type="checkbox" checked={how} onChange={(e) => setHow(e.target.checked)} className="h-4 w-4 accent-[#2563eb]" /> Show how each is counted</label>}>
        <div className="-m-5 overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="bg-[#0c1e3e] text-left text-xs font-bold text-[#fff]">
                <th className="px-5 py-2.5">Metric</th>
                <th className="px-3 text-right">{data.label}{data.running && " so far"}</th><th className="px-3 text-right">{data.previous_label}</th>
                <th className="px-3 text-right">Change</th><th className="px-3 text-right" title={`From ${data.since_label}`}>To date (from {data.since_label})</th><th className="px-5">Note</th>
              </tr>
            </thead>
            {data.sections.map((s) => (
              <tbody key={s.key}>
                <tr><th colSpan={6} className="border-t border-subtle bg-surface-2 px-5 py-2 text-left text-xs font-bold text-secondary">{s.label}{s.key === "positions" && ` (openings${person ? "; for one person, the positions they approved" : ""})`}</th></tr>
                {data.metrics.filter((m) => m.section === s.key).map((m) => (
                  <tr key={m.key} className="border-t border-subtle align-top hover:bg-surface-2">
                    <td className="px-5 py-2.5 font-semibold text-primary">{nameOf(m, data.running)}{how && <span className="block max-w-xl text-xs font-normal leading-snug text-muted">{m.hint}</span>}</td>
                    <td className="px-3 py-2.5 text-right text-base font-extrabold text-primary">{cell(m, "month", m.value)}</td>
                    <td className="px-3 py-2.5 text-right text-secondary">{cell(m, "previous", m.previous)}</td>
                    <td className="px-3 py-2.5 text-right"><Move good={toneOf(m, data.running)} change={m.change} unit={m.unit} /></td>
                    <td className="px-3 py-2.5 text-right text-secondary">{cell(m, "to_date", m.to_date)}</td>
                    <td className="px-5 py-2.5 text-xs text-muted">
                      {[madeOf(m), m.sub || (m.value == null ? whyBlank(m) : null), m.from && `counted from ${dayName(m.from)}`].filter(Boolean).join(" · ")}
                    </td>
                  </tr>
                ))}
                {s.key === "funnel" && data.ratios.map((r) => (
                  <tr key={r.key} className="border-t border-subtle hover:bg-surface-2">
                    <td className="px-5 py-2.5 font-semibold text-primary">{r.label}</td>
                    <td className="px-3 text-right text-base font-extrabold tabular-nums text-primary">{show(r.value, "%")}</td>
                    <td className="px-3 text-right tabular-nums text-secondary">{show(r.previous, "%")}</td>
                    <td className="px-3 text-right"><Move good={data.running ? "flat" : "up"} change={r.change} unit="%" /></td>
                    <td className="px-3 text-right tabular-nums text-secondary">{show(r.to_date, "%")}</td>
                    <td className="px-5 text-xs text-muted">{r.of[0] ?? "—"} of {r.of[1] ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          {starts && <p className="border-t border-subtle px-5 py-3 text-xs text-muted">{starts}</p>}
        </div>
      </Card>

      <Card icon={UserRound} accent="linear-gradient(135deg,#d97706,#be123c)" title="Person by person" hint={`${data.label}. Darker is higher in that column. Click a name to see one person.`}>
        <div className="-m-5 overflow-x-auto">
          <table className="w-full min-w-[1080px] text-sm">
            <thead><tr className="bg-surface-2 text-xs font-bold text-secondary">
              <th className="sticky left-0 bg-surface-2 px-5 py-2.5 text-left">Name</th>
              {PERSON_COLS.map((k) => <th key={k} className="px-2 py-2.5 text-center font-bold leading-tight" title={by[k]?.hint}>{by[k]?.label}</th>)}
            </tr></thead>
            <tbody>
              {peopleShown(data.people, person).map((p) => (
                <tr key={p.user_id} className="border-t border-subtle">
                  <td className="sticky left-0 bg-surface-1 px-5 py-2">
                    <button type="button" onClick={() => setPerson(person === p.user_id ? null : p.user_id)} aria-pressed={person === p.user_id}
                      className={`flex items-center gap-2.5 whitespace-nowrap text-left font-semibold hover:text-brand-600 dark:hover:text-brand-300 ${person === p.user_id ? "text-brand-600 dark:text-brand-300" : "text-primary"}`}>
                      <Avatar name={p.name} id={p.user_id} size={30} /> <span>{p.name}{!p.is_rmg && <span className="block text-[11px] font-normal text-muted">not in the RMG role</span>}</span>
                    </button>
                  </td>
                  {PERSON_COLS.map((k) => {
                    const v = p.figures[k];
                    return <td key={k} className={`px-2 text-center tabular-nums ${v ? "font-bold text-primary" : "text-muted"}`} style={v ? { background: `rgba(37,99,235,${0.06 + 0.24 * (v / peak[k])})` } : undefined}>{show(v)}</td>;
                  })}
                </tr>
              ))}
              {peopleShown(data.people, person).length === 0 && <tr><td colSpan={13} className="p-6 text-center text-muted">Nobody has work recorded in this month.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <ReviewNotes data={data} onAdd={onAdd} />
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
        A dash means Orbit has no record for that month; it is not zero. The numbers per person can add up to less than the team when a record names nobody.
      </p>
    </>
  );
}
