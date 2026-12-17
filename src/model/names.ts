import type { Guest } from './types';

export const UNNAMED = 'Convidado sem nome';

/** Placeholder plus-ones are stored as "Acompanhante de" + the host's full name. */
export const PLUS_ONE = 'Acompanhante de';
export const isPlusOne = (g: Pick<Guest, 'firstName'>) => g.firstName === PLUS_ONE;

export const fullName = (g: Pick<Guest, 'firstName' | 'lastName'>) =>
  [g.firstName, g.lastName].filter(Boolean).join(' ').trim() || UNNAMED;

export function initials(g: Pick<Guest, 'firstName' | 'lastName'>): string {
  const f = g.firstName.trim()[0] ?? '';
  const l = g.lastName.trim()[0] ?? '';
  return (f + l).toUpperCase() || '?';
}

/** Lower-case, accent-free text. Normalise both the names and what people type, so "João" finds "Joao". */
export const searchKey = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const nameKey = (g: Pick<Guest, 'firstName' | 'lastName'>) => searchKey(fullName(g));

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
