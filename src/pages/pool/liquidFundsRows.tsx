import type { ReactNode } from 'react';
import { assetEntry, assetLabel, readFunds } from '@/lib/reserve';
import { formatUsdt } from '@/lib/format';
import { shortAddress } from './PoolWalletsPage';
import type { Nav } from '@/api/investments';

type Row = { k: string; v: ReactNode };

/** A value with a muted note under it, right-aligned, for a Lines row. */
function stacked(value: string, note: string | null, warn: boolean): ReactNode {
  return (
    <span className="flex flex-col items-end text-right">
      <span className={warn ? 'text-warn-fg' : undefined}>{value}</span>
      {note ? <span className="text-xs font-normal text-muted">{note}</span> : null}
    </span>
  );
}

/**
 * Liquid Funds as Lines rows: the pool Safe's USDT, each other asset it holds (BLOCKS today) at its USDT value after
 * its haircut, or left out with the reason, and the total. While the Safe can't be read now, the assets and the total
 * are the last good reading, and the total says so.
 */
export function liquidFundsRows(nav: Nav): Row[] {
  const address = nav.safe?.address ? ` (${shortAddress(nav.safe.address)})` : '';
  return [
    { k: `Safe USDT${address}`, v: nav.safe?.usdt && readFunds(nav) !== null ? formatUsdt(nav.safe.usdt) : 'Not read now' },
    ...(nav.liquidFundsAssets ?? []).map((a) => {
      const e = assetEntry(a);
      return { k: assetLabel(a), v: stacked(e.value, e.note, e.unavailable) };
    }),
    { k: nav.liquidFundsStale ? '= Liquid Funds (last good reading)' : '= Liquid Funds', v: readFunds(nav) === null ? 'Not read now' : formatUsdt(nav.liquidFunds) }
  ];
}
