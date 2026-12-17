import { X } from 'lucide-react';
import { cx } from '../../components/ui';
import { planIndex } from '../../model/selectors';
import type { PlanDoc } from '../../model/types';
import { centerOnPoint, useUi } from '../../store/uiStore';

/** Colour key for the graduates. Picking one highlights their guests and lists the tables they sit at. */
export function GroupLegend({ doc }: { doc: PlanDoc }) {
  const focus = useUi((s) => s.focusGroupId);
  const groups = Object.values(doc.groups);
  if (!groups.length) return null;

  const index = planIndex(doc);
  const total = new Map<string, number>();
  const seated = new Map<string, number>();
  for (const g of Object.values(doc.guests)) {
    if (!g.groupId || g.rsvp === 'declined') continue;
    total.set(g.groupId, (total.get(g.groupId) ?? 0) + 1);
    if (g.tableId) seated.set(g.groupId, (seated.get(g.groupId) ?? 0) + 1);
  }
  const active = focus ? doc.groups[focus] : undefined;
  const tables = active
    ? Object.values(doc.tables)
        .map((t) => ({
          t,
          n: [...(index.seating.get(t.id)?.values() ?? [])].filter((g) => g.groupId === active.id).length,
        }))
        .filter((x) => x.n > 0)
        .sort((a, b) => a.t.name.localeCompare(b.t.name, undefined, { numeric: true }))
    : [];
  const missing = active ? (total.get(active.id) ?? 0) - (seated.get(active.id) ?? 0) : 0;

  return (
    <>
      <div className="flex min-w-0 flex-wrap gap-1" role="group" aria-label="Formandos" data-testid="legend">
        {groups.map((g) => {
          const on = g.id === active?.id;
          return (
            <button
              key={g.id}
              aria-pressed={on}
              title={on ? 'Mostrar todos' : `Destacar convidados de ${g.name}`}
              onClick={() => useUi.getState().set({ focusGroupId: on ? null : g.id })}
              className={cx(
                'flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium',
                on ? 'border-ink bg-sunken' : 'border-transparent hover:bg-sunken',
                active && !on && 'opacity-60',
              )}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-ink/30"
                style={{ background: g.color }}
                aria-hidden
              />
              {g.name}
              <span className="text-muted">
                {seated.get(g.id) ?? 0}/{total.get(g.id) ?? 0}
              </span>
            </button>
          );
        })}
      </div>
      {active && (
        <div
          className="absolute inset-x-0 top-full z-10 flex max-h-24 flex-wrap items-center gap-1 overflow-auto border-b border-line bg-surface/95 px-3 py-1.5 text-xs shadow-soft"
          data-testid="legend-tables"
        >
          {tables.map(({ t, n }) => (
            <button
              key={t.id}
              className="chip bg-sunken hover:bg-accent-soft"
              onClick={() => centerOnPoint(t.x, t.y, Math.max(useUi.getState().viewport.zoom, 0.9))}
            >
              {t.name} <strong>({n})</strong>
            </button>
          ))}
          {missing > 0 && <span className="px-1 text-warn">{missing} sem mesa</span>}
          <button
            className="icon-btn h-8 min-h-0 w-8"
            onClick={() => useUi.getState().set({ focusGroupId: null })}
            aria-label="Mostrar todos"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
