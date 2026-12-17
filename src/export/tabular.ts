// Spreadsheet (guest list + one row per seat) and JSON backup.
import { fullName } from '../model/names';
import type { PlanDoc } from '../model/types';

const RSVP = { attending: 'Confirmado', pending: 'Aguardando', declined: 'Não vai' };

export function guestRows(doc: PlanDoc): string[][] {
  const parties = new Map<string, string>();
  const rows = Object.values(doc.guests)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
    .map((g) => {
      if (g.partyId && !parties.has(g.partyId)) parties.set(g.partyId, `F${parties.size + 1}`);
      return [
        fullName(g),
        g.groupId ? (doc.groups[g.groupId]?.name ?? '') : '',
        g.tableId ? (doc.tables[g.tableId]?.name ?? '') : '',
        RSVP[g.rsvp],
        g.partyId ? parties.get(g.partyId)! : '',
        g.notes,
      ];
    });
  return [['Nome', 'Formando', 'Mesa', 'Presença', 'Família', 'Observações'], ...rows];
}

export function rosterRows(doc: PlanDoc): string[][] {
  const out: string[][] = [['Mesa', 'Convidado', 'Formando']];
  const tables = Object.values(doc.tables).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
  for (const t of tables) {
    const gs = Object.values(doc.guests)
      .filter((g) => g.tableId === t.id)
      .sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0));
    for (const g of gs) out.push([t.name, fullName(g), g.groupId ? (doc.groups[g.groupId]?.name ?? '') : '']);
    if (gs.length === 0) out.push([t.name, '(vazia)', '']);
  }
  return out;
}

export async function toXlsx(doc: PlanDoc): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const sheet = (rows: string[][]) =>
    rows.map((r, i) =>
      r.map((value) => ({ value, type: String, fontWeight: i === 0 ? ('bold' as const) : undefined })),
    );
  return (await writeXlsxFile([sheet(guestRows(doc)), sheet(rosterRows(doc))], {
    sheets: ['Convidados', 'Mesas'],
    columns: [Array(6).fill({ width: 24 }), Array(3).fill({ width: 24 })],
  })) as unknown as Blob;
}

export function backupJson(doc: PlanDoc): string {
  return JSON.stringify(
    { app: 'wedding-seating', format: 1, exportedAt: new Date().toISOString(), doc },
    null,
    1,
  );
}
