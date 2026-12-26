import { formatNumber } from './format';

// The network default penalty bands (#268): each band an unpaid % range, over its from % and up to its to % (the upper
// edge included), with the band points a voucher loses before the link weight. The backend checks a proposed table
// again; this catches the same problems as they're typed, so the admin sees them beside the row.

export const MAX_BANDS = 20;

/** A band as the GP API holds it. */
export interface Band {
  fromPercent?: number | string;
  toPercent?: number | string;
  points?: number | string;
}

/** A band being edited: what's typed in each box, and an id so React keeps a row's inputs when one above is removed. */
export interface DraftBand {
  id: number;
  from: string;
  to: string;
  points: string;
}

/** A checked band, as sent. */
export interface CheckedBand {
  fromPercent: number;
  toPercent: number;
  points: number;
}

export interface BandCheck {
  /** the table as sent, lowest first, when it has no problem */
  bands?: CheckedBand[];
  /** a problem with one row's own boxes, by row id */
  rows: Record<number, string>;
  /** a problem with the table as a whole: a gap, an overlap, its ends */
  table?: string;
}

const NUMBER = /^\d+(\.\d+)?$/;

/** A typed figure from 0 to 100 with at most 4 decimals, or a message naming the box. */
function figure(text: string, name: string): number | string {
  const t = text.trim();
  if (!t) return `Enter the ${name}.`;
  if (!NUMBER.test(t)) return `The ${name} must be a number such as 20 or 12.5, with no % sign.`;
  if ((t.split('.')[1] ?? '').length > 4) return `The ${name} can have at most 4 decimals.`;
  const n = Number(t);
  if (n > 100) return `The ${name} must be from 0 to 100.`;
  return n;
}

const pct = (n: number) => `${formatNumber(n)}%`;

/**
 * Checks a draft table as the GP API will: 1 to 20 bands, each with from below to, figures 0 to 100 with at most 4
 * decimals, together covering over 0% up to 100% with no gap or overlap, and not the same as the table in force.
 */
export function checkBands(draft: readonly DraftBand[], current: readonly Band[] = []): BandCheck {
  const rows: Record<number, string> = {};
  if (!draft.length) return { rows, table: 'The table needs at least one band.' };
  if (draft.length > MAX_BANDS) return { rows, table: `The table can have at most ${MAX_BANDS} bands.` };
  const read: (CheckedBand & { id: number })[] = [];
  for (const d of draft) {
    const from = figure(d.from, 'from %');
    const to = figure(d.to, 'to %');
    const points = figure(d.points, 'band points');
    const problem = [from, to, points].find((v) => typeof v === 'string');
    if (typeof problem === 'string') rows[d.id] = problem;
    else if ((from as number) >= (to as number)) rows[d.id] = 'The from % must be below the to %.';
    else read.push({ id: d.id, fromPercent: from as number, toPercent: to as number, points: points as number });
  }
  if (Object.keys(rows).length) return { rows };
  const sorted = [...read].sort((a, b) => a.fromPercent - b.fromPercent || a.toPercent - b.toPercent);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  if (first.fromPercent !== 0) return { rows, table: `The first band must start at 0% (over 0%), not ${pct(first.fromPercent)}.` };
  for (let i = 1; i < sorted.length; i++) {
    const before = sorted[i - 1]!;
    const band = sorted[i]!;
    if (band.fromPercent > before.toPercent) return { rows, table: `Gap: no band covers over ${pct(before.toPercent)} up to ${pct(band.fromPercent)}.` };
    if (band.fromPercent < before.toPercent) return { rows, table: `Overlap: over ${pct(before.fromPercent)} up to ${pct(before.toPercent)} and over ${pct(band.fromPercent)} up to ${pct(band.toPercent)} overlap.` };
  }
  if (last.toPercent !== 100) return { rows, table: `The last band must end at 100%, not ${pct(last.toPercent)}.` };
  const bands = sorted.map(({ fromPercent, toPercent, points }) => ({ fromPercent, toPercent, points }));
  if (sameBands(bands, current)) return { rows, table: 'These are the bands in force. Change at least one figure.' };
  return { rows, bands };
}

/** Whether two tables hold the same bands, figure by figure. */
export function sameBands(a: readonly Band[], b: readonly Band[]): boolean {
  return a.length === b.length && a.every((x, i) => Number(x.fromPercent) === Number(b[i]!.fromPercent) && Number(x.toPercent) === Number(b[i]!.toPercent) && Number(x.points) === Number(b[i]!.points));
}

/** The points one tier loses for a band: band points × link weight, at most the per-default maximum, to 4 decimals. */
export function tierPoints(points: number | string | undefined, weight: number | string | undefined, max: number | string | undefined): number | undefined {
  if (points === undefined || weight === undefined || points === '' || !NUMBER.test(String(points).trim())) return undefined;
  const raw = Number(points) * Math.max(0, Number(weight));
  const capped = max === undefined ? raw : Math.min(raw, Math.max(0, Number(max)));
  return Math.round(capped * 10_000) / 10_000;
}

/** "0–20: 2 · 20–40: 4", a table on one line, for a change in the history. */
export const bandsLine = (bands: readonly Band[] | undefined) =>
  bands?.length ? bands.map((b) => `${formatNumber(b.fromPercent)}–${formatNumber(b.toPercent)}: ${formatNumber(b.points)}`).join(' · ') : '—';
