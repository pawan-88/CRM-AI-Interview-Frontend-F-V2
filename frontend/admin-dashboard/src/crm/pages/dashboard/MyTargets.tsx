/** The TA's own targets on the Dashboard: today, this week, this month (24 Dec 2026).
 *  Renders nothing until RMG has set a target. */
import { Target } from "lucide-react";

import { ProgressBar, StateWord } from "../reports/TaTargets";
import { UNITS, goLine } from "../reports/taTargetsModel";
import type { Mine, Unit } from "../reports/taTargetsModel";
import { useDeskData } from "./DeskWidgets";

const HEAD: Record<Unit, string> = { day: "Today", week: "This week", month: "This month" };

export function MyTargets() {
  const { data } = useDeskData<Mine>("/api/reports/ta-targets/mine", { live: 60_000 });
  if (!data || (!data.has_targets && !data.coming?.length)) return null;
  const units = UNITS.filter((u) => data.figures.some((f) => f[u].target != null));
  return (
    <section className="overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
      <header className="flex flex-wrap items-center gap-3 border-b border-subtle px-5 py-3.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl text-[#fff]" style={{ background: "linear-gradient(135deg,#4338ca,#7e22ce)" }}><Target size={18} aria-hidden /></span>
        <div><h2 className="text-base font-bold text-primary">My targets</h2>
          <p className="text-xs text-muted">{data.set_by ? `Set by ${data.set_by}. ` : ""}Orbit counts your work by itself.</p></div>
      </header>
      {data.has_targets && <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="bg-surface-2 text-left text-xs font-bold text-secondary"><th className="px-5 py-2.5">Work</th>
            {units.map((u) => <th key={u} className="min-w-[10rem] px-4 py-2.5" title={data.labels?.[u]}>{HEAD[u]}{u === "day" && data.works_today === false ? " · off" : ""}</th>)}</tr></thead>
          <tbody>
            {data.figures.map((f) => (
              <tr key={f.key} className="border-t border-subtle align-top">
                <th className="px-5 py-3 text-left font-semibold text-primary" title={f.hint}>{f.label}</th>
                {units.map((u) => {
                  const p = f[u];
                  return (
                    <td key={u} className="px-4 py-3">
                      {p.target == null ? <span className="text-muted">{p.actual ? `${p.actual} done` : "—"}</span> : (
                        <>
                          <span className="flex items-baseline justify-between gap-2"><span className="whitespace-nowrap"><b className="text-lg tabular-nums text-primary">{p.actual}</b><span className="text-muted"> of {p.target}</span></span><StateWord p={p} /></span>
                          <ProgressBar p={p} />
                          {!!p.to_go && <span className="mt-1 block text-xs text-muted">{goLine(p)}</span>}
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
      {!!data.coming?.length && (
        <p className="border-t border-subtle px-5 py-3 text-sm text-secondary">
          <b className="text-primary">Coming up</b>{data.coming.map((c) => <span key={c.label}> · {c.label}: {c.words}</span>)}
        </p>
      )}
    </section>
  );
}
