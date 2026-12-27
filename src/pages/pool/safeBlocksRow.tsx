import type { ReactNode } from 'react';
import { SAFE_BLOCKS_LABEL, safeBlocksEntry } from '@/lib/reserve';
import type { Nav } from '@/api/investments';

/** The pool Safe's BLOCKS as a Lines row: amount and ≈ USDT value, labelled as not counted in Liquid Funds. */
export function safeBlocksRow(b: Nav['safeBlocks']): { k: string; v: ReactNode } {
  const e = safeBlocksEntry(b);
  return {
    k: SAFE_BLOCKS_LABEL,
    v: (
      <span className="flex flex-col items-end text-right">
        <span className={e.unavailable ? 'text-warn-fg' : undefined}>{e.value}</span>
        {e.note ? <span className="text-xs font-normal text-muted">{e.note}</span> : null}
      </span>
    )
  };
}
