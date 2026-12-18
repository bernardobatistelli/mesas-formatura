import { describe, expect, it } from 'vitest';
import type { Guest, PlanDoc } from '../model/types';
import { formandoLines, guestRows } from './tabular';

const guest = (
  id: string,
  firstName: string,
  tableId: string | null,
  seat: number,
  partyId: string | null = null,
  extra: Partial<Guest> = {},
) =>
  ({
    id,
    firstName,
    lastName: '',
    groupId: 'f',
    partyId,
    rsvp: 'attending',
    notes: '',
    tableId,
    seat,
    locked: false,
    ...extra,
  }) as Guest;

const doc = {
  groups: { f: { id: 'f', name: 'Gabola', color: '#000' }, o: { id: 'o', name: 'Outro', color: '#000' } },
  tables: {
    m2: { id: 'm2', name: 'Mesa 2' },
    m10: { id: 'm10', name: 'Mesa 10' },
  },
  guests: {
    a: guest('a', 'Ana', 'm2', 0, 'p'),
    b: guest('b', 'Bruno', 'm2', 1, 'p'),
    c: guest('c', 'Caio', 'm2', 2),
    d: guest('d', 'Davi', 'm10', 0, 'q'),
    e: guest('e', 'Eva', 'm10', 1, 'q'),
    k: guest('k', 'Kiko', 'm10', 2, 'q', { notes: 'Criança, 6 anos' }),
    x: guest('x', 'Xavier', 'm2', 3, null, { groupId: 'o' }),
    n: guest('n', 'Nina', null, 0, null, { rsvp: 'declined' }),
    s: guest('s', 'Sol', null, 0),
  },
  settings: { includePending: true },
} as unknown as PlanDoc;

describe('planilha', () => {
  it('lista de um formando no formato das listas: mesa, adultos, casais numa linha', () => {
    expect(formandoLines(doc, 'f').map((l) => l.text)).toEqual([
      'Mesa 2 (3 adultos)',
      'Ana e Bruno',
      'Caio',
      '',
      'Mesa 10 (2 adultos e 1 criança)',
      'Davi, Eva e Kiko',
      '',
      'Sem mesa (1 adulto)',
      'Sol',
    ]);
  });

  it('o principal da família vem primeiro, mesmo sentado depois', () => {
    const withLead = {
      ...doc,
      guests: {
        ...doc.guests,
        b: { ...doc.guests.b, partyLead: true },
        e: { ...doc.guests.e, partyLead: true },
      },
    };
    const texts = formandoLines(withLead, 'f').map((l) => l.text);
    expect(texts).toContain('Bruno e Ana');
    expect(texts).toContain('Eva, Davi e Kiko');
  });

  it('mostra o acompanhante na lista por nome', () => {
    const rows = guestRows(doc);
    expect(rows[0][4]).toBe('Acompanhantes');
    expect(rows.find((r) => r[0] === 'Ana')![4]).toBe('Bruno');
    expect(rows.find((r) => r[0] === 'Caio')![4]).toBe('');
  });
});
