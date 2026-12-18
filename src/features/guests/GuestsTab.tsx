import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Link2,
  Lock,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  UserPlus,
  Users,
  Scale,
} from 'lucide-react';
import { cx, EmptyState, GroupChip } from '../../components/ui';
import { fullName, matchesName, orderParty, splitName } from '../../model/names';
import { planIndex } from '../../model/selectors';
import type { Guest, Rsvp } from '../../model/types';
import { addGuest, linkHousehold, removeGuests, updateGuest, updateGuests } from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { useUi } from '../../store/uiStore';
import { GuestEditor } from './GuestEditor';
import { GroupsDialog } from './GroupsDialog';
import { RulesDialog } from '../rules/RulesDialog';

export const RSVP_LABEL: Record<Rsvp, string> = {
  attending: 'Confirmado',
  pending: 'Aguardando',
  declined: 'Não vai',
};

export function GuestsTab() {
  const doc = usePlan((s) => s.doc!);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [rsvp, setRsvp] = useState<'all' | Rsvp>('all');
  const [group, setGroup] = useState<string>('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [quick, setQuick] = useState('');

  const guests = useMemo(() => Object.values(doc.guests), [doc.guests]);
  const groups = useMemo(
    () => Object.values(doc.groups).sort((a, b) => a.name.localeCompare(b.name)),
    [doc.groups],
  );
  const filtered = useMemo(() => {
    // households stay adjacent, under their main person's name, main person first
    const rank = new Map<string, number>();
    const hostKey = new Map<string, string>();
    for (const [pid, members] of planIndex(doc).parties) {
      const ordered = orderParty(members);
      ordered.forEach((m, i) => rank.set(m.id, i));
      hostKey.set(pid, fullName(ordered[0]));
    }
    const sortKey = (g: Guest) =>
      g.partyId && hostKey.has(g.partyId) ? hostKey.get(g.partyId)! + '\u0000' + g.partyId : fullName(g);
    return guests
      .filter(
        (g) =>
          (rsvp === 'all' || g.rsvp === rsvp) &&
          (group === 'all' || (group === 'none' ? !g.groupId : g.groupId === group)),
      )
      .filter((g) => matchesName(g, q))
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  }, [guests, doc, q, rsvp, group]);

  const counts = useMemo(
    () => ({
      attending: guests.filter((g) => g.rsvp === 'attending').length,
      pending: guests.filter((g) => g.rsvp === 'pending').length,
      declined: guests.filter((g) => g.rsvp === 'declined').length,
    }),
    [guests],
  );

  const selected = [...sel].filter((id) => doc.guests[id]);
  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const quickAdd = () => {
    const name = quick.trim();
    if (!name) return;
    addGuest(splitName(name));
    setQuick('');
  };

  const dialogs = (
    <>
      <GroupsDialog open={groupsOpen} onClose={() => setGroupsOpen(false)} />
      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
      {editing && doc.guests[editing] && <GuestEditor guestId={editing} onClose={() => setEditing(null)} />}
    </>
  );

  if (guests.length === 0)
    return (
      <div className="h-full overflow-auto">
        <EmptyState
          icon={<Users size={26} />}
          title="Monte a lista de convidados"
          actions={
            <>
              <button
                className="btn-secondary h-12 px-5"
                onClick={() => setEditing(addGuest({ firstName: '' }))}
              >
                <UserPlus size={18} /> Adicionar convidado
              </button>
            </>
          }
        >
          Adicione as pessoas aqui ou abra um backup com a lista pronta em Exportar → Abrir backup.
        </EmptyState>
        {dialogs}
      </div>
    );

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line bg-surface px-3 py-3 sm:px-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="font-display text-3xl font-semibold leading-none">Convidados</h1>
            <p className="mt-1 text-xs text-muted" data-testid="guest-counts">
              {guests.length} no total · {counts.attending} confirmados · {counts.pending} aguardando ·{' '}
              {counts.declined} não vão
            </p>
          </div>
          <button className="btn-secondary" onClick={() => setGroupsOpen(true)}>
            <Tags size={16} /> Formandos
          </button>
          <button className="btn-secondary" onClick={() => setRulesOpen(true)} data-testid="rules-open">
            <Scale size={16} /> Regras <span className="text-muted">{Object.keys(doc.rules).length}</span>
          </button>
          <button
            className="btn-primary"
            onClick={() =>
              useUi.getState().set({ tab: Object.keys(doc.tables).length ? 'seating' : 'layout' })
            }
          >
            Próximo: {Object.keys(doc.tables).length ? 'mesas' : 'salão'} <ArrowRight size={16} />
          </button>
        </div>
        <div className="mx-auto mt-3 flex max-w-6xl flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              className="input pl-9"
              placeholder="Buscar convidado"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Buscar convidado"
            />
          </div>
          <select
            className="input w-auto"
            value={rsvp}
            onChange={(e) => setRsvp(e.target.value as typeof rsvp)}
            aria-label="Filtrar por presença"
          >
            <option value="all">Todas as presenças</option>
            <option value="attending">Confirmado</option>
            <option value="pending">Aguardando</option>
            <option value="declined">Não vai</option>
          </select>
          <select
            className="input w-auto"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            aria-label="Filtrar por formando"
          >
            <option value="all">Todos os formandos</option>
            <option value="none">Sem formando</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              quickAdd();
            }}
          >
            <input
              className="input w-44"
              placeholder="Adicionar: nome"
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              aria-label="Nome do novo convidado"
              data-testid="quick-add"
            />
            <button className="btn-secondary" type="submit" aria-label="Adicionar convidado">
              <Plus size={16} />
            </button>
          </form>
        </div>
      </div>

      {selected.length > 0 && (
        <div
          className="slide-up border-b border-line bg-accent-soft px-3 py-2 sm:px-5"
          role="toolbar"
          aria-label="Ações em grupo"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 text-sm">
            <strong>{selected.length} selecionados</strong>
            <select
              className="input h-9 min-h-0 w-auto"
              value=""
              aria-label="Definir formando dos selecionados"
              onChange={(e) =>
                e.target.value &&
                updateGuests(selected, { groupId: e.target.value === 'none' ? null : e.target.value })
              }
            >
              <option value="">Definir formando…</option>
              <option value="none">Sem formando</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              className="input h-9 min-h-0 w-auto"
              value=""
              aria-label="Definir presença dos selecionados"
              onChange={(e) => e.target.value && updateGuests(selected, { rsvp: e.target.value as Rsvp })}
            >
              <option value="">Definir presença…</option>
              <option value="attending">Confirmado</option>
              <option value="pending">Aguardando</option>
              <option value="declined">Não vai</option>
            </select>
            {selected.length > 1 && (
              <button className="btn-secondary h-9 min-h-0" onClick={() => linkHousehold(selected)}>
                <Link2 size={14} /> Ligar como família
              </button>
            )}
            <button
              className="btn-danger h-9 min-h-0"
              onClick={() => (removeGuests(selected), setSel(new Set()))}
            >
              <Trash2 size={14} /> Excluir
            </button>
            <button className="btn-ghost h-9 min-h-0" onClick={() => setSel(new Set())}>
              Limpar
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto scrollbar-thin">
        <table
          className="mx-auto w-full max-w-6xl border-separate border-spacing-0 text-sm"
          data-testid="guest-table"
        >
          <thead className="sticky top-0 z-10 bg-bg text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="w-10 border-b border-line px-3 py-2">
                <input
                  type="checkbox"
                  aria-label="Selecionar todos"
                  checked={filtered.length > 0 && filtered.every((g) => sel.has(g.id))}
                  onChange={(e) => setSel(e.target.checked ? new Set(filtered.map((g) => g.id)) : new Set())}
                  className="h-4 w-4 accent-[rgb(var(--accent))]"
                />
              </th>
              <th className="border-b border-line px-2 py-2">Nome</th>
              <th className="hidden border-b border-line px-2 py-2 md:table-cell">Formando</th>
              <th className="border-b border-line px-2 py-2">Presença</th>
              <th className="hidden border-b border-line px-2 py-2 sm:table-cell">Mesa</th>
              <th className="w-24 border-b border-line px-2 py-2">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((g, i) => {
              const prev = filtered[i - 1];
              const inParty = !!g.partyId && prev?.partyId === g.partyId;
              const grp = g.groupId ? doc.groups[g.groupId] : null;
              const table = g.tableId ? doc.tables[g.tableId] : null;
              return (
                <tr
                  key={g.id}
                  className={cx('cv-auto group hover:bg-sunken/60', sel.has(g.id) && 'bg-accent-soft/60')}
                  data-testid="guest-row"
                >
                  <td className="border-b border-line/60 px-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={sel.has(g.id)}
                      onChange={() => toggle(g.id)}
                      aria-label={`Selecionar ${fullName(g)}`}
                      className="h-4 w-4 accent-[rgb(var(--accent))]"
                    />
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    <button
                      className="flex min-h-[36px] items-center gap-2 text-left"
                      onClick={() => setEditing(g.id)}
                    >
                      {inParty && (
                        <span
                          className="ml-1 h-5 w-3 rounded-bl-md border-b-2 border-l-2 border-line"
                          aria-hidden
                        />
                      )}
                      <span className={cx('font-medium', g.rsvp === 'declined' && 'text-muted line-through')}>
                        {fullName(g)}
                      </span>
                      {g.partyId && !inParty && (
                        <span className="chip bg-sunken text-muted" title="Família: muda de mesa junto">
                          <Link2 size={11} /> família
                        </span>
                      )}
                      {g.locked && <Lock size={12} className="text-muted" aria-label="Travado" />}
                    </button>
                  </td>
                  <td className="hidden border-b border-line/60 px-2 py-1.5 md:table-cell">
                    {grp ? (
                      <GroupChip name={grp.name} color={grp.color} />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    <select
                      className="h-8 rounded-md border border-transparent bg-transparent px-1 text-sm hover:border-line"
                      value={g.rsvp}
                      onChange={(e) => updateGuest(g.id, { rsvp: e.target.value as Rsvp })}
                      aria-label={`Presença de ${fullName(g)}`}
                    >
                      <option value="attending">Confirmado</option>
                      <option value="pending">Aguardando</option>
                      <option value="declined">Não vai</option>
                    </select>
                  </td>
                  <td className="hidden border-b border-line/60 px-2 py-1.5 text-muted sm:table-cell">
                    {table ? table.name : '—'}
                  </td>
                  <td className="whitespace-nowrap border-b border-line/60 px-1 py-1.5 text-right">
                    <button
                      className="icon-btn h-9 w-9"
                      onClick={() => setEditing(g.id)}
                      aria-label={`Editar ${fullName(g)}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-btn h-9 w-9 text-muted hover:text-danger"
                      onClick={() => removeGuests([g.id])}
                      aria-label={`Excluir ${fullName(g)}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">Nenhum convidado encontrado.</p>
        )}
      </div>
      {dialogs}
    </div>
  );
}
