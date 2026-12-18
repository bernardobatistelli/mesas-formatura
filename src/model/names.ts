import type { Guest } from './types';

export const UNNAMED = 'Convidado sem nome';

/** Placeholder plus-ones are stored as "Acompanhante de" + the host's full name. */
export const PLUS_ONE = 'Acompanhante de';
export const isPlusOne = (g: Pick<Guest, 'firstName'>) => g.firstName === PLUS_ONE;

/**
 * A family's members, main person first: the one marked as main, otherwise the first in seat order (the order the
 * lists were typed in), then by name. A placeholder plus-one never comes first.
 */
export const orderParty = <T extends Pick<Guest, 'firstName' | 'lastName' | 'partyLead' | 'seat'>>(
  members: T[],
): T[] => {
  const seat = (g: T) => g.seat ?? Number.MAX_SAFE_INTEGER;
  return [...members].sort(
    (a, b) =>
      Number(!!b.partyLead) - Number(!!a.partyLead) ||
      Number(isPlusOne(a)) - Number(isPlusOne(b)) ||
      seat(a) - seat(b) ||
      fullName(a).localeCompare(fullName(b)),
  );
};

export const fullName = (g: Pick<Guest, 'firstName' | 'lastName'>) =>
  [g.firstName, g.lastName].filter(Boolean).join(' ').trim() || UNNAMED;

export function initials(g: Pick<Guest, 'firstName' | 'lastName'>): string {
  const f = g.firstName.trim()[0] ?? '';
  const l = g.lastName.trim()[0] ?? '';
  return (f + l).toUpperCase() || '?';
}

/**
 * The typed text must appear as is in the name, in upper or lower case. Text typed without any accent also
 * finds accented names, so "joao" finds "João"; typing "João" finds only "João".
 */
export function matchesName(g: Pick<Guest, 'firstName' | 'lastName'>, typed: string): boolean {
  const k = typed.trim().toLowerCase().normalize('NFC');
  const name = fullName(g).toLowerCase().normalize('NFC');
  return name.includes(k) || name.normalize('NFD').replace(/\p{M}/gu, '').includes(k);
}

/** Split "Smith, John" or "John Q. Smith" into first/last. */
export function splitName(full: string): { firstName: string; lastName: string } {
  const s = full.trim().replace(/\s+/g, ' ');
  if (!s) return { firstName: '', lastName: '' };
  if (s.includes(',')) {
    const [last, first] = s.split(',', 2).map((p) => p.trim());
    return { firstName: first ?? '', lastName: last ?? '' };
  }
  const parts = s.split(' ');
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  // keep particles with the surname: "Anna van der Berg"
  const particles = new Set([
    'van',
    'von',
    'de',
    'der',
    'da',
    'das',
    'do',
    'dos',
    'del',
    'di',
    'la',
    'le',
    'du',
    'st.',
    'bin',
    'al',
  ]);
  let i = parts.length - 1;
  while (i > 1 && particles.has(parts[i - 1].toLowerCase())) i--;
  return { firstName: parts.slice(0, i).join(' '), lastName: parts.slice(i).join(' ') };
}
