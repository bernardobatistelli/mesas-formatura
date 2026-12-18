// Spreadsheet (guest list + one row per couple/family at each table) and JSON backup.
import { fullName, orderParty } from '../model/names';
import { planIndex } from '../model/selectors';
import type { Guest, PlanDoc } from '../model/types';

const RSVP = { attending: 'Confirmado', pending: 'Aguardando', declined: 'Não vai' };

const groupName = (doc: PlanDoc, g: Guest) => (g.groupId ? (doc.groups[g.groupId]?.name ?? '') : '');

export function guestRows(doc: PlanDoc): string[][] {
  const { parties } = planIndex(doc);
  const rows = Object.values(doc.guests)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
    .map((g) => [
      fullName(g),
      groupName(doc, g),
      g.tableId ? (doc.tables[g.tableId]?.name ?? '') : '',
      RSVP[g.rsvp],
      g.partyId
        ? (parties.get(g.partyId) ?? [])
            .filter((m) => m.id !== g.id)
            .map(fullName)
            .join(', ')
        : '',
      g.notes,
    ]);
  return [['Nome', 'Formando', 'Mesa', 'Presença', 'Acompanhantes', 'Observações'], ...rows];
}

/** "Ana", "Ana e Bruno", "Ana, Bruno e Caio". */
const joinNames = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');

// ponytail: children are the guests with "criança" in the notes, as the lists were imported; add a field if that drifts.
const isChild = (g: Guest) => /crian/i.test(g.notes);

export interface Line {
  text: string;
  header?: boolean;
}

/**
 * One graduate's list in the format they wrote it: "Mesa 1 (7 adultos)", then one line per couple or family
 * ("Claimir José Tobaldini e Roseli"), a blank line between tables. Guests who said no are left out.
 */
export function formandoLines(doc: PlanDoc, groupId: string): Line[] {
  const byTable = new Map<string, Guest[]>();
  for (const g of Object.values(doc.guests)) {
    if (g.groupId !== groupId || g.rsvp === 'declined') continue;
    const k = g.tableId && doc.tables[g.tableId] ? g.tableId : '';
    byTable.set(k, [...(byTable.get(k) ?? []), g]);
  }
  const name = (k: string) => (k ? doc.tables[k].name : 'Sem mesa');
  const keys = [...byTable.keys()].sort((a, b) =>
    !a ? 1 : !b ? -1 : name(a).localeCompare(name(b), undefined, { numeric: true }),
  );
  const out: Line[] = [];
  for (const k of keys) {
    const gs = byTable.get(k)!.sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0));
    const kids = gs.filter(isChild).length;
    const people = [count(gs.length - kids, 'adulto', 'adultos'), count(kids, 'criança', 'crianças')];
    if (out.length) out.push({ text: '' });
    out.push({ text: `${name(k)} (${people.filter(Boolean).join(' e ')})`, header: true });
    const units = new Map<string, Guest[]>();
    for (const g of gs) units.set(g.partyId ?? g.id, [...(units.get(g.partyId ?? g.id) ?? []), g]);
    for (const u of units.values()) out.push({ text: joinNames(orderParty(u).map(fullName)) });
  }
  return out;
}

export const linesSheet = (lines: Line[]) =>
  lines.map((l) => [
    l.text ? { value: l.text, type: String, fontWeight: l.header ? ('bold' as const) : undefined } : null,
  ]);

/** Excel refuses sheet names over 31 characters or with []:*?/\ in them. */
export const sheetName = (s: string) => s.replace(/[[\]:*?/\\]/g, '').slice(0, 31) || 'Formando';

export async function toXlsx(doc: PlanDoc): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const groups = Object.values(doc.groups).sort((a, b) => a.name.localeCompare(b.name));
  const guests = guestRows(doc).map((r, i) =>
    r.map((value) => ({ value, type: String, fontWeight: i === 0 ? ('bold' as const) : undefined })),
  );
  return (await writeXlsxFile([guests, ...groups.map((g) => linesSheet(formandoLines(doc, g.id)))], {
    sheets: ['Convidados', ...groups.map((g) => sheetName(g.name))],
    columns: [Array(6).fill({ width: 24 }), ...groups.map(() => [{ width: 60 }])],
  })) as unknown as Blob;
}

export function backupJson(doc: PlanDoc): string {
  return JSON.stringify(
    { app: 'wedding-seating', format: 1, exportedAt: new Date().toISOString(), doc },
    null,
    1,
  );
}
