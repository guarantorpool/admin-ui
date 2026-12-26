import { bandsLine, checkBands, sameBands, tierPoints, type DraftBand } from './bands';

let id = 0;
const row = (from: string, to: string, points: string): DraftBand => ({ id: id++, from, to, points });
const SEEDED = [
  { fromPercent: 0, toPercent: 20, points: 2 },
  { fromPercent: 20, toPercent: 40, points: 4 },
  { fromPercent: 40, toPercent: 60, points: 6 },
  { fromPercent: 60, toPercent: 80, points: 8 },
  { fromPercent: 80, toPercent: 100, points: 10 }
];

describe('network default bands', () => {
  it('sends a valid draft lowest band first', () => {
    const check = checkBands([row('50', '100', '7'), row('0', '50', '3.5')], SEEDED);
    expect(check.table).toBeUndefined();
    expect(check.bands).toEqual([
      { fromPercent: 0, toPercent: 50, points: 3.5 },
      { fromPercent: 50, toPercent: 100, points: 7 }
    ]);
  });

  it('shows gaps, overlaps and the ends as a table problem', () => {
    expect(checkBands([row('0', '20', '2'), row('30', '100', '4')]).table).toBe('Gap: no band covers over 20% up to 30%.');
    expect(checkBands([row('0', '30', '2'), row('20', '100', '4')]).table).toBe('Overlap: over 0% up to 30% and over 20% up to 100% overlap.');
    expect(checkBands([row('10', '100', '2')]).table).toContain('first band must start at 0%');
    expect(checkBands([row('0', '90', '2')]).table).toContain('last band must end at 100%');
    expect(checkBands([]).table).toContain('at least one band');
    expect(checkBands(SEEDED.map((b) => row(String(b.fromPercent), String(b.toPercent), String(b.points))), SEEDED).table).toContain('bands in force');
  });

  it('shows a bad box beside its own row', () => {
    const bad = row('0', '100', '');
    const reversed = row('60', '40', '1');
    const check = checkBands([bad, reversed, row('0', '120', '1'), row('0', '10.12345', '1'), row('0', '10', '5%')]);
    expect(check.bands).toBeUndefined();
    expect(check.rows[bad.id]).toBe('Enter the band points.');
    expect(check.rows[reversed.id]).toBe('The from % must be below the to %.');
    expect(Object.values(check.rows)).toEqual(expect.arrayContaining(['The to % must be from 0 to 100.', 'The to % can have at most 4 decimals.', 'The band points must be a number such as 20 or 12.5, with no % sign.']));
  });

  it('previews each tier as band points × link weight, capped per default', () => {
    expect(tierPoints('10', '0.5', '10')).toBe(5);
    expect(tierPoints('12.5', '1', '10')).toBe(10);
    expect(tierPoints('6', '0.2', 10)).toBe(1.2);
    expect(tierPoints('', '1', '10')).toBeUndefined();
    expect(tierPoints('x', '1', '10')).toBeUndefined();
  });

  it('compares tables and writes one on a line', () => {
    expect(sameBands(SEEDED, SEEDED.map((b) => ({ ...b, points: String(b.points) })))).toBe(true);
    expect(sameBands(SEEDED, SEEDED.slice(1))).toBe(false);
    expect(bandsLine(SEEDED.slice(0, 2))).toBe('0–20: 2 · 20–40: 4');
    expect(bandsLine(undefined)).toBe('—');
  });
});
