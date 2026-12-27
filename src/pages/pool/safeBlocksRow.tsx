import type { ReactNode } from 'react';
import { SAFE_BLOCKS_LABEL, SAFE_BLOCKS_NAV_LABEL, safeBlocksEntry, safeBlocksNavEntry } from '@/lib/reserve';
import type { Nav } from '@/api/investments';

/**
 * The pool Safe's BLOCKS as a Lines row. Beside Liquid Funds: amount and ≈ USDT value, labelled as not counted in
 * Liquid Funds. On the Pool NAV ('nav'): one of the lines making up the NAV, or why the NAV excludes them.
 */
export function safeBlocksRow(b: Nav['safeBlocks'], as: 'liquid' | 'nav' = 'liquid'): { k: string; v: ReactNode } {
  const e = as === 'nav' ? safeBlocksNavEntry(b) : safeBlocksEntry(b);
  return {
    k: as === 'nav' ? SAFE_BLOCKS_NAV_LABEL : SAFE_BLOCKS_LABEL,
    v: (
      <span className="flex flex-col items-end text-right">
        <span className={e.unavailable ? 'text-warn-fg' : undefined}>{e.value}</span>
        {e.note ? <span className="text-xs font-normal text-muted">{e.note}</span> : null}
      </span>
    )
  };
}
