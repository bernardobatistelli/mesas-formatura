// User-level commands. Each is one undoable step.
import { nextGroupColor } from '../lib/colors';
import { uid } from '../lib/id';
import {
  ELEMENT_DEFAULTS,
  makeElement,
  makeGuest,
  makeTable,
  nextTableNumber,
  isSegment,
} from '../model/factory';
import { fullName } from '../model/names';
import {
  assignGuests,
  compactTable,
  deleteGuests,
  deleteTables,
  partyMembers,
  unassignGuests,
} from '../model/ops';
import type {
  ElementKind,
  FloorElement,
  Guest,
  Group,
  PlanDoc,
  Rule,
  Table,
  TableShape,
} from '../model/types';
import { commit, getDoc } from './planStore';
import { toast } from './toastStore';
import { useUi } from './uiStore';

// ---------- guests
export function addGuest(over: Partial<Guest> = {}): string {
  const g = makeGuest({ rsvp: 'attending', ...over });
  commit('Adicionar convidado', (d) => {
    d.guests[g.id] = g;
  });
  return g.id;
}

export function updateGuest(id: string, patch: Partial<Guest>) {
  commit(
    'Editar convidado',
    (d) => {
      const g = d.guests[id];
      if (!g) return false;
      Object.assign(g, patch);
      if (patch.rsvp === 'declined' && g.tableId && !g.locked) {
        g.tableId = null;
        g.seat = null;
      }
    },
    `guest:${id}`,
  );
}

export function updateGuests(ids: string[], patch: Partial<Guest>) {
  commit('Editar convidados', (d) => {
    for (const id of ids) if (d.guests[id]) Object.assign(d.guests[id], patch);
  });
}

export function removeGuests(ids: string[]) {
  if (!ids.length) return;
  const label = ids.length === 1 ? fullName(getDoc().guests[ids[0]]) : `${ids.length} convidados`;
  commit('Excluir convidados', (d) => deleteGuests(d, ids));
  toast.info(`Removido: ${label}.`, {
    label: 'Desfazer',
    run: () => import('./planStore').then((m) => m.undo()),
  });
}

export function linkHousehold(ids: string[]) {
  if (ids.length < 2) return;
  commit('Ligar família', (d) => {
    const existing = ids.map((id) => d.guests[id]?.partyId).find(Boolean);
    const pid = existing ?? uid();
    for (const id of ids) if (d.guests[id]) d.guests[id].partyId = pid;
  });
}

export function unlinkHousehold(id: string) {
  commit('Desligar família', (d) => {
    const g = d.guests[id];
    if (!g?.partyId) return false;
    const pid = g.partyId;
    g.partyId = null;
    delete g.partyLead;
    const rest = Object.values(d.guests).filter((x) => x.partyId === pid);
    if (rest.length === 1) {
      rest[0].partyId = null;
      delete rest[0].partyLead;
    }
  });
}

/** Make this guest the family's main person: their name comes first in lists and in the spreadsheet. */
export function setPartyLead(id: string) {
  commit('Mudar principal da família', (d) => {
    const g = d.guests[id];
    if (!g?.partyId || g.partyLead) return false;
    for (const x of Object.values(d.guests)) if (x.partyId === g.partyId) delete x.partyLead;
    g.partyLead = true;
  });
}

// ---------- seating
/** Seat a guest (and, if `withParty`, their household) at a table / seat. */
export function seatGuests(
  guestIds: string[],
  tableId: string,
  seat: number | null,
  withParty = false,
): boolean {
  const doc = getDoc();
  let ids = guestIds;
  if (withParty) {
    const all = new Set<string>();
    for (const id of guestIds) for (const m of partyMembers(doc, doc.guests[id])) all.add(m.id);
    ids = [...all];
  }
  const locked = ids.filter((id) => doc.guests[id]?.locked && doc.guests[id].tableId !== tableId);
  if (locked.length) {
    toast.warn(`${fullName(doc.guests[locked[0]])} está com o lugar travado. Destrave para mover.`);
    return false;
  }
  if (doc.tables[tableId]?.locked) {
    toast.warn(`${doc.tables[tableId].name} está travada.`);
    return false;
  }
  const declined = ids.filter((id) => doc.guests[id]?.rsvp === 'declined');
  let reason = '';
  const ok = commit(ids.length > 1 ? 'Sentar família' : 'Sentar convidado', (d) => {
    const r = assignGuests(d, ids, tableId, seat);
    if (!r.ok) {
      reason = r.reason;
      return false;
    }
    return true;
  });
  if (!ok) {
    if (reason) toast.warn(reason);
    return false;
  }
  if (declined.length) toast.info(`Atenção: ${fullName(doc.guests[declined[0]])} disse que não vai.`);
  return true;
}

export function unseatGuests(ids: string[]) {
  const doc = getDoc();
  const movable = ids.filter((id) => !doc.guests[id]?.locked);
  if (movable.length < ids.length) toast.warn('Convidados travados continuam no lugar.');
  if (!movable.length) return;
  commit('Tirar da mesa', (d) => unassignGuests(d, movable));
}

export function clearSeating(tableIds?: string[]) {
  commit('Esvaziar mesa', (d) => {
    for (const g of Object.values(d.guests)) {
      if (g.locked || !g.tableId) continue;
      if (d.tables[g.tableId]?.locked) continue;
      if (tableIds && !tableIds.includes(g.tableId)) continue;
      g.tableId = null;
      g.seat = null;
    }
  });
}

export function applyAssignments(assignments: Record<string, { tableId: string; seat: number } | null>) {
  commit('Distribuição automática', (d) => {
    for (const [id, a] of Object.entries(assignments)) {
      const g = d.guests[id];
      if (!g || g.locked) continue;
      g.tableId = a?.tableId ?? null;
      g.seat = a?.seat ?? null;
    }
  });
}

// ---------- tables
export function addTable(shape: TableShape, x: number, y: number): string {
  const doc = getDoc();
  const t = makeTable(shape, x, y, `Mesa ${nextTableNumber(doc)}`);
  commit('Adicionar mesa', (d) => {
    d.tables[t.id] = t;
  });
  useUi.getState().set({ selection: [t.id] });
  return t.id;
}

export function updateTable(id: string, patch: Partial<Table>) {
  commit(
    'Editar mesa',
    (d) => {
      const t = d.tables[id];
      if (!t) return false;
      Object.assign(t, patch);
      if (patch.capacity != null) compactTable(d, id);
    },
    `table:${id}`,
  );
}

export function moveItems(moves: { id: string; x: number; y: number; x2?: number; y2?: number }[]) {
  commit('Mover', (d) => {
    for (const m of moves) {
      const t = d.tables[m.id];
      if (t) {
        t.x = m.x;
        t.y = m.y;
        continue;
      }
      const e = d.elements[m.id];
      if (e) {
        e.x = m.x;
        e.y = m.y;
        if (m.x2 != null) e.x2 = m.x2;
        if (m.y2 != null) e.y2 = m.y2;
      }
    }
  });
}

export function duplicateItems(ids: string[]) {
  const newIds: string[] = [];
  commit('Duplicar', (d) => {
    let n = nextTableNumber(d);
    for (const id of ids) {
      const t = d.tables[id];
      if (t) {
        const c: Table = {
          ...t,
          id: uid(),
          x: t.x + 60,
          y: t.y + 60,
          locked: false,
          name: /\d+\s*$/.test(t.name) ? t.name.replace(/\d+\s*$/, String(n++)) : `${t.name} (cópia)`,
        };
        d.tables[c.id] = c;
        newIds.push(c.id);
      }
      const e = d.elements[id];
      if (e) {
        const c: FloorElement = { ...e, id: uid(), x: e.x + 60, y: e.y + 60 };
        if (c.x2 != null) c.x2 += 60;
        if (c.y2 != null) c.y2 += 60;
        d.elements[c.id] = c;
        newIds.push(c.id);
      }
    }
  });
  useUi.getState().set({ selection: newIds });
}

export function deleteItems(ids: string[]) {
  if (!ids.length) return;
  const doc = getDoc();
  const seated = Object.values(doc.guests).filter((g) => g.tableId && ids.includes(g.tableId)).length;
  commit('Excluir', (d) => {
    deleteTables(
      d,
      ids.filter((id) => d.tables[id]),
    );
    for (const id of ids) delete d.elements[id];
  });
  useUi.getState().set({ selection: [] });
  toast.info(seated ? `Excluído. ${seated} convidado(s) voltaram para a lista dos sem mesa.` : 'Excluído.', {
    label: 'Desfazer',
    run: () => import('./planStore').then((m) => m.undo()),
  });
}

export function setLocked(ids: string[], locked: boolean) {
  commit(locked ? 'Travar' : 'Destravar', (d) => {
    for (const id of ids) {
      if (d.tables[id]) d.tables[id].locked = locked;
      if (d.guests[id]) d.guests[id].locked = locked;
    }
  });
}

// ---------- floor elements
export function addElement(
  kind: ElementKind,
  x: number,
  y: number,
  over: Partial<FloorElement> = {},
): string {
  const e = makeElement(kind, x, y, over);
  commit(`Adicionar ${ELEMENT_DEFAULTS[kind].label.toLowerCase()}`, (d) => {
    d.elements[e.id] = e;
  });
  return e.id;
}

export function addSegments(kind: ElementKind, segs: { x: number; y: number; x2: number; y2: number }[]) {
  if (!isSegment(kind) || !segs.length) return;
  commit(segs.length > 1 ? `Adicionar ${segs.length} paredes` : 'Adicionar parede', (d) => {
    for (const s of segs) {
      const e = makeElement(kind, 0, 0, s);
      d.elements[e.id] = e;
    }
  });
}

export function updateElement(id: string, patch: Partial<FloorElement>) {
  commit(
    'Editar item',
    (d) => {
      const e = d.elements[id];
      if (!e) return false;
      Object.assign(e, patch);
    },
    `element:${id}`,
  );
}

// ---------- groups & rules
export function addGroup(name: string): string {
  const id = uid();
  commit('Adicionar formando', (d) => {
    const g: Group = { id, name, color: nextGroupColor(Object.values(d.groups).map((x) => x.color)) };
    d.groups[id] = g;
  });
  return id;
}

export function updateGroup(id: string, patch: Partial<Group>) {
  commit(
    'Editar formando',
    (d) => {
      if (d.groups[id]) Object.assign(d.groups[id], patch);
    },
    `group:${id}`,
  );
}

export function deleteGroup(id: string) {
  commit('Excluir formando', (d) => {
    delete d.groups[id];
    for (const g of Object.values(d.guests)) if (g.groupId === id) g.groupId = null;
  });
}

export function addRule(r: Omit<Rule, 'id'>): string | null {
  if (r.a === r.b) {
    toast.warn('Escolha dois convidados diferentes.');
    return null;
  }
  const doc = getDoc();
  const dup = Object.values(doc.rules).find(
    (x) => ((x.a === r.a && x.b === r.b) || (x.a === r.b && x.b === r.a)) && x.kind === r.kind,
  );
  if (dup) {
    commit('Editar regra', (d) => {
      d.rules[dup.id].scope = r.scope;
    });
    return dup.id;
  }
  const opposite = Object.values(doc.rules).find(
    (x) => ((x.a === r.a && x.b === r.b) || (x.a === r.b && x.b === r.a)) && x.kind !== r.kind,
  );
  const id = uid();
  commit('Adicionar regra', (d) => {
    if (opposite) delete d.rules[opposite.id];
    d.rules[id] = { ...r, id };
  });
  return id;
}

export function deleteRule(id: string) {
  commit('Excluir regra', (d) => {
    delete d.rules[id];
  });
}

export function renamePlan(name: string) {
  commit('Renomear plano', (d) => {
    d.name = name.slice(0, 120) || 'Nossa formatura';
  });
}

export function updateSettings(patch: Partial<PlanDoc['settings']>) {
  commit('Configurações', (d) => {
    Object.assign(d.settings, patch);
  });
}

export function setBackdrop(b: PlanDoc['backdrop']) {
  commit(b ? 'Imagem do salão' : 'Remover imagem do salão', (d) => {
    d.backdrop = b;
  });
}

export function updateBackdrop(patch: Partial<NonNullable<PlanDoc['backdrop']>>) {
  commit('Imagem do salão', (d) => {
    if (d.backdrop) Object.assign(d.backdrop, patch);
  });
}

export function replaceWholeDoc(next: PlanDoc, label: string) {
  commit(label, (d) => {
    Object.assign(d, next);
  });
}
