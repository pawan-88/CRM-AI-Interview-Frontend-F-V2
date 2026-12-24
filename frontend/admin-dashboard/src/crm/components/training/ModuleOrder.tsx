/**
 * Module order — Admin / RMG / a manager set the order a trainee learns a course in
 * (21 Dec 2026). Server: services/training_learning.py (`assign` keeps the picked order,
 * `reorder` changes a training already given), training_library.set_course_order (the
 * course's own default order; a OneDrive sync keeps it).
 *
 *  - `ModuleOrderList`     — drag the handle or use ↑ ↓; optional tick to include; a
 *                            started module is locked in place.
 *  - `TraineePathPreview`  — "what the trainee will see": the numbered path.
 *  - `ReorderTrainingDialog` — change the order of a training already given.
 *  - `CourseOrderDialog`   — the course's default order (Bench ▸ Courses).
 */
import { useMemo, useRef, useState, type DragEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical, ListOrdered, Lock, RotateCcw, Save } from "lucide-react";
import { crmDelete, crmPut } from "../../api";
import { DialogActions, DialogFailure, DialogHero, DialogSection } from "../dialogKit";
import { Modal } from "../ui";

type Toast = (m: string, k?: "ok" | "err") => void;

export type OrderItem = {
  id: number; title: string;
  /** Where it sits in the course's own order (1-based) — shows "was #n" when moved. */
  coursePos?: number;
  meta?: string; badge?: string; badgeTone?: "ok" | "muted";
  /** Started or finished by the trainee — stays where it is. */
  locked?: boolean; lockedWhy?: string;
};

/* ------------------------------------------------------------------ pure helpers */

/** Move one entry from index `from` to `to` (both clamped); a new array. */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const out = arr.slice();
  if (from < 0 || from >= out.length) return out;
  const t = Math.max(0, Math.min(out.length - 1, to));
  const [x] = out.splice(from, 1);
  out.splice(t, 0, x);
  return out;
}

/** Same ids in the same order? */
export function sameOrder(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Locked items may not move: they keep their place at the front, in today's order. */
export function withLockedFirst(ids: number[], locked: Set<number>, original: number[]): number[] {
  const keep = original.filter((i) => locked.has(i));
  return [...keep, ...ids.filter((i) => !locked.has(i))];
}

/* ------------------------------------------------------------------ the list */

export function ModuleOrderList({ items, order, onOrder, picked, onToggle }: {
  items: OrderItem[]; order: number[]; onOrder: (ids: number[]) => void;
  /** With `picked`, each row has a tick; unticked rows are left out of the numbering. */
  picked?: Set<number>; onToggle?: (id: number) => void;
}) {
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items]);
  const locked = useMemo(() => new Set(items.filter((m) => m.locked).map((m) => m.id)), [items]);
  const dragFrom = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const firstFree = order.findIndex((i) => !locked.has(i));
  const move = (from: number, to: number) => {
    if (to < firstFree || locked.has(order[from])) return;
    onOrder(moveItem(order, from, to));
  };
  let n = 0;
  return (
    <ol className="space-y-1.5" aria-label="Module order">
      {order.map((id, i) => {
        const m = byId.get(id);
        if (!m) return null;
        const on = picked ? picked.has(id) : true;
        if (on) n += 1;
        const moved = m.coursePos != null && m.coursePos !== i + 1;
        const canMove = !m.locked;
        return (
          <li key={id}
            draggable={canMove}
            onDragStart={(e: DragEvent) => { dragFrom.current = i; e.dataTransfer.effectAllowed = "move"; }}
            onDragOver={(e: DragEvent) => { if (dragFrom.current != null && i >= firstFree) { e.preventDefault(); setOver(i); } }}
            onDragLeave={() => setOver((o) => (o === i ? null : o))}
            onDrop={(e: DragEvent) => { e.preventDefault(); if (dragFrom.current != null) move(dragFrom.current, i); dragFrom.current = null; setOver(null); }}
            onDragEnd={() => { dragFrom.current = null; setOver(null); }}
            className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors ${
              over === i ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40" : on ? "border-subtle bg-surface-1" : "border-subtle bg-surface-2 opacity-60"}`}>
            {canMove
              ? <GripVertical size={16} className="shrink-0 cursor-grab text-muted" aria-hidden />
              : <span title={m.lockedWhy || "Already started — stays here"}><Lock size={14} className="shrink-0 text-muted" aria-hidden /></span>}
            {picked && onToggle && (
              <input type="checkbox" checked={on} onChange={() => onToggle(id)} aria-label={`Include ${m.title}`} className="h-4 w-4 accent-indigo-600" />
            )}
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${on ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200" : "bg-surface-2 text-muted"}`}>
              {on ? n : "–"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-primary">{m.title}</span>
              {(m.meta || m.locked) && <span className="block truncate text-xs text-muted">{m.locked ? (m.lockedWhy || "Already started — stays here") : m.meta}</span>}
            </span>
            {moved && <span className="hidden shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 sm:inline">was #{m.coursePos}</span>}
            {m.badge && <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline ${m.badgeTone === "ok" ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200" : "bg-surface-2 text-muted"}`}>{m.badge}</span>}
            <span className="flex shrink-0 gap-1">
              <button type="button" aria-label={`Move ${m.title} up`} disabled={!canMove || i <= firstFree} onClick={() => move(i, i - 1)}
                className="grid h-8 w-8 place-items-center rounded-lg ring-1 ring-subtle text-secondary hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-30 dark:hover:bg-indigo-950/40"><ArrowUp size={14} /></button>
              <button type="button" aria-label={`Move ${m.title} down`} disabled={!canMove || i === order.length - 1} onClick={() => move(i, i + 1)}
                className="grid h-8 w-8 place-items-center rounded-lg ring-1 ring-subtle text-secondary hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-30 dark:hover:bg-indigo-950/40"><ArrowDown size={14} /></button>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ preview */

export function TraineePathPreview({ name, course, titles, custom }: { name: string; course: string; titles: string[]; custom: boolean }) {
  return (
    <div className="space-y-2.5">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">What {name.split(" ")[0] || name} will see</p>
      <div className="rounded-2xl bg-gradient-to-br from-sky-700 to-indigo-700 p-3.5 text-white">
        <p className="text-xs text-white/85">My Workspace ▸ Training</p>
        <p className="mt-0.5 text-base font-bold">{course || "Pick a course"}</p>
        <p className="mt-1 text-xs text-white/90">{titles.length} module{titles.length === 1 ? "" : "s"} · {custom ? "in an order set for them" : "in the course order"}</p>
      </div>
      <ol className="space-y-1.5">
        {titles.map((t, k) => (
          <li key={`${t}-${k}`} className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 ${k === 0 ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30" : "border-subtle bg-surface-1"}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${k === 0 ? "bg-emerald-600 text-white" : "bg-surface-2 text-muted"}`}>{k + 1}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-primary">{t}</span>
              <span className="block truncate text-[11px] text-muted">{k === 0 ? "Opens first — start here" : `Opens after ${titles[k - 1]} is finished`}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ dialogs */

/** Change the order of a training already given. `items` are its progress rows. */
export function ReorderTrainingDialog({ title, employeeName, items, url, onClose, onDone, toast }: {
  title: string; employeeName: string; items: OrderItem[]; url: string;
  onClose: () => void; onDone: () => void; toast?: Toast;
}) {
  const start = items.map((m) => m.id);
  const locked = useMemo(() => new Set(items.filter((m) => m.locked).map((m) => m.id)), [items]);
  const [order, setOrder] = useState(() => withLockedFirst(start, locked, start));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const changed = !sameOrder(order, start);
  const byId = new Map(items.map((m) => [m.id, m.title]));
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await crmPut(url, { ids: order }); toast?.(r.message || "Order saved"); onDone(); onClose(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Change module order" onClose={onClose} xl dirty={changed}
      hero={<DialogHero tone="indigo" icon={ListOrdered} eyebrow="Change module order" title={`${title} — ${employeeName}`}
        subtitle="Modules already started stay where they are. The rest open in the order you set." />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="indigo" icon={Save} label="Save order" disabled={!changed}
        hint={changed ? `${employeeName} is told and sees the new order in My Workspace ▸ Training` : "Move a module to change the order"} onConfirm={() => void save()} />}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-3">
          <DialogFailure message={err} />
          <DialogSection n={1} title="The order they learn in" hint="Drag the handle or use ↑ ↓."
            action={<button type="button" disabled={!changed} onClick={() => setOrder(start)} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 disabled:opacity-40 dark:text-indigo-300"><RotateCcw size={12} /> Undo changes</button>}>
            <ModuleOrderList items={items} order={order} onOrder={setOrder} />
          </DialogSection>
        </div>
        <TraineePathPreview name={employeeName} course={title} titles={order.map((i) => byId.get(i) || "")} custom={changed} />
      </div>
    </Modal>
  );
}

/** The course's own default order (Bench ▸ Courses). */
export function CourseOrderDialog({ course, items, customOrder, setBy, onClose, onDone, toast }: {
  course: { id: number; title: string; source: string }; items: OrderItem[];
  customOrder: boolean; setBy?: string | null; onClose: () => void; onDone: () => void; toast?: Toast;
}) {
  const start = items.map((m) => m.id);
  const [order, setOrder] = useState(start);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const changed = !sameOrder(order, start);
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await crmPut(`/api/training-library/courses/${course.id}/order`, { ids: order }); toast?.(r.message || "Order saved"); onDone(); onClose(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const reset = async () => {
    setBusy(true); setErr("");
    try { const r = await crmDelete(`/api/training-library/courses/${course.id}/order`); toast?.(r.message || "Back to the folder order"); onDone(); onClose(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Course module order" onClose={onClose} medium dirty={changed}
      hero={<DialogHero tone="indigo" icon={ListOrdered} eyebrow="Course module order" title={course.title}
        subtitle="New trainings start in this order. Trainees already learning keep their own order." />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="indigo" icon={Save} label="Save as the course order" disabled={!changed}
        hint={course.source === "onedrive" ? "A OneDrive sync keeps this order; new folders go to the end" : "Move a module to change the order"} onConfirm={() => void save()} />}>
      <div className="space-y-3">
        <DialogFailure message={err} />
        {customOrder && (
          <div className="flex flex-wrap items-center gap-2 rounded-card bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-800">
            Order set by hand{setBy ? ` by ${setBy}` : ""}.
            {course.source === "onedrive" && (
              <button type="button" disabled={busy} onClick={() => void reset()} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold underline">
                <RotateCcw size={12} /> Back to the OneDrive folder order
              </button>
            )}
          </div>
        )}
        <ModuleOrderList items={items} order={order} onOrder={setOrder} />
      </div>
    </Modal>
  );
}
