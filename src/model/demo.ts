// Example plan: 6 graduates x 66 guests (396) at the 54 starter tables. Also used by the tests.
import { nextGroupColor } from '../lib/colors';
import { addStarterTables, emptyDoc, makeGuest } from './factory';
import type { PlanDoc } from './types';

const GRADUATES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio'];
const FIRST = 'João Maria Pedro Lúcia Carlos Rita Paulo Vera Marcos Sônia André'.split(' ');
const LAST = 'Silva Souza Rossi Batista Lima Costa'.split(' ');

export function buildDemoDoc(): PlanDoc {
  const doc = emptyDoc('Exemplo de formatura');
  addStarterTables(doc);
  GRADUATES.forEach((name, gi) => {
    const groupId = `formando-${gi}`;
    doc.groups[groupId] = {
      id: groupId,
      name,
      color: nextGroupColor(Object.values(doc.groups).map((g) => g.color)),
    };
    LAST.forEach((lastName, li) =>
      FIRST.forEach((firstName, fi) => {
        const g = makeGuest({
          firstName,
          lastName: `${lastName} ${name[0]}.`,
          groupId,
          // the first four of every surname come as two couples
          partyId: fi < 4 ? `familia-${gi}-${li}-${Math.floor(fi / 2)}` : null,
          rsvp: fi === 10 ? 'pending' : 'attending',
        });
        doc.guests[g.id] = g;
      }),
    );
  });
  return doc;
}
