import { uid } from '../lib/id';
import type { ElementKind, FloorElement, Guest, PlanDoc, Table, TableShape } from './types';

/** Tables start with DEFAULT_SEATS and may grow up to MAX_SEATS. */
export const DEFAULT_SEATS = 8;
export const MAX_SEATS = 9;

export const SHAPE_DEFAULTS: Record<TableShape, { w: number; h: number; capacity: number; label: string }> = {
  round: { w: 150, h: 150, capacity: DEFAULT_SEATS, label: 'Redonda' },
  oval: { w: 240, h: 150, capacity: DEFAULT_SEATS, label: 'Oval' },
  rect: { w: 240, h: 80, capacity: DEFAULT_SEATS, label: 'Retangular' },
  square: { w: 150, h: 150, capacity: DEFAULT_SEATS, label: 'Quadrada' },
};

export const SEGMENT_KINDS: ElementKind[] = ['wall', 'door', 'window'];
export const isSegment = (k: ElementKind) => SEGMENT_KINDS.includes(k);

export const ELEMENT_DEFAULTS: Record<ElementKind, { w: number; h: number; label: string }> = {
  wall: { w: 15, h: 0, label: 'Parede' },
  door: { w: 15, h: 90, label: 'Porta' },
  window: { w: 12, h: 120, label: 'Janela' },
  stage: { w: 488, h: 244, label: 'Palco' },
  danceFloor: { w: 488, h: 488, label: 'Pista de dança' },
  bar: { w: 300, h: 76, label: 'Bar' },
  buffet: { w: 366, h: 76, label: 'Buffet' },
  dj: { w: 180, h: 90, label: 'DJ' },
  photoBooth: { w: 240, h: 240, label: 'Fotos' },
  entrance: { w: 180, h: 50, label: 'Entrada' },
  label: { w: 220, h: 50, label: 'Texto' },
};

export function emptyDoc(name = 'Nossa formatura'): PlanDoc {
  return {
    schemaVersion: 1,
    name,
    eventDate: '',
    guests: {},
    groups: {},
    tables: {},
    rules: {},
    elements: {},
    backdrop: null,
    settings: { units: 'm', snap: true, layers: 'both', showNames: true, includePending: true },
  };
}

export function nextTableNumber(doc: Pick<PlanDoc, 'tables'>): number {
  let max = 0;
  for (const t of Object.values(doc.tables)) {
    const m = /(\d+)\s*$/.exec(t.name);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

export function makeTable(
  shape: TableShape,
  x: number,
  y: number,
  name: string,
  over: Partial<Table> = {},
): Table {
  const d = SHAPE_DEFAULTS[shape];
  return {
    id: uid(),
    name,
    shape,
    x,
    y,
    w: d.w,
    h: d.h,
    rotation: 0,
    capacity: d.capacity,
    locked: false,
    ...over,
  };
}

export function makeElement(
  kind: ElementKind,
  x: number,
  y: number,
  over: Partial<FloorElement> = {},
): FloorElement {
  const d = ELEMENT_DEFAULTS[kind];
  if (isSegment(kind)) {
    const len = kind === 'wall' ? 400 : d.h;
    return { id: uid(), kind, x: x - len / 2, y, x2: x + len / 2, y2: y, w: d.w, h: 0, rotation: 0, ...over };
  }
  return {
    id: uid(),
    kind,
    x,
    y,
    w: d.w,
    h: d.h,
    rotation: 0,
    label: kind === 'label' ? 'Texto' : undefined,
    ...over,
  };
}

export function makeGuest(over: Partial<Guest> = {}): Guest {
  return {
    id: uid(),
    firstName: '',
    lastName: '',
    groupId: null,
    partyId: null,
    rsvp: 'pending',
    notes: '',
    tableId: null,
    seat: null,
    locked: false,
    ...over,
  };
}

/** Starter room: 54 round tables (432 seats) in a numbered 9 x 6 grid. Everything can be moved or deleted. */
export function addStarterTables(doc: PlanDoc): void {
  for (let i = 0; i < 54; i++) {
    const t = makeTable('round', 200 + (i % 9) * 340, 200 + Math.floor(i / 9) * 340, `Mesa ${i + 1}`);
    doc.tables[t.id] = t;
  }
}
