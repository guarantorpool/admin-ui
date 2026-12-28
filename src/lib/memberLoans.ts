import type { MemberLoan } from '@/api/loans';
import { dayInZone, formatDate, formatNumber } from './format';

/** What the Loans tab is narrowed to; an empty one leaves that filter out. The days are as a date input holds them. */
export interface LoanFilters {
  search: string;
  from: string;
  to: string;
  status: string;
}

export const NO_LOAN_FILTERS: LoanFilters = { search: '', from: '', to: '', status: '' };

export const loansFiltered = (f: LoanFilters) => Boolean(f.search.trim() || f.from || f.to || f.status);

const tidy = (text: string) => text.toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim();

/** A day as it may be typed, with or without a leading 0: "5 Sep 2026", "5 September 2026", "2026-09-05" or "5/9/2026". */
function dayTexts(value: string | undefined): string[] {
  const day = dayInZone(value);
  if (!day) return [];
  const [y, m, d] = day.split('-') as [string, string, string];
  const month = new Date(`${day}T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  // the screen's own short month is "Sept"
  const named = [formatDate(value), `${Number(d)} ${month.slice(0, 3)} ${y}`, `${Number(d)} ${month} ${y}`];
  return [...named, ...named.map((text) => text.padStart(text.length + d.length - String(Number(d)).length, '0')), day, `${d}/${m}/${y}`, `${Number(d)}/${Number(m)}/${y}`];
}

/** Whether the search names the loan's amount, one of its two dates or its guarantee. */
function found(l: MemberLoan, search: string): boolean {
  const q = tidy(search);
  if (!q) return true;
  if (l.guaranteeId?.toLowerCase().includes(q)) return true;
  const amounts = l.borrowed ? [`${formatNumber(l.borrowed, 2)} USDT`, `${formatNumber(l.borrowed)} USDT`] : [];
  // from the start of a word, so "1.9" isn't found in "21.90" nor "7 Oct" in "27 Oct"
  return [...amounts, ...dayTexts(l.openedAt), ...dayTexts(l.dueAt)].some((text) => ` ${tidy(text)}`.includes(` ${q}`));
}

/** The loans every filter lets through, in the order given. From and To are days the loan was requested on. */
export function filterLoans(loans: MemberLoan[], f: LoanFilters): MemberLoan[] {
  return loans.filter((l) => {
    const day = dayInZone(l.openedAt);
    return (!f.status || l.status === f.status) && (!f.from || day >= f.from) && (!f.to || day <= f.to) && found(l, f.search);
  });
}
