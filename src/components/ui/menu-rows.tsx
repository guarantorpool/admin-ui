import * as React from 'react';
import { useCompact } from '@/lib/useMedia';
import { cn } from '@/lib/utils';
import { RowMenu, type RowAction } from './row-menu';
import type { Column } from './rows';

/** A table with each row's options at its end; at phone width a list with the first column, the last beside it and `sub` below. */
export function MenuRows<T>({ label, rows, rowKey, columns, grid, minWidth = 640, menuFor, sub, nameOf }: { label: string; rows: T[]; rowKey: (row: T) => string; columns: Column<T>[]; grid: string; minWidth?: number; menuFor: (row: T) => RowAction[]; sub: (row: T) => React.ReactNode; /** the row's name for its menu's label, when its first cell isn't text */ nameOf?: (row: T) => string }) {
  const compact = useCompact();
  const anyMenu = rows.some((r) => menuFor(r).length > 0);
  const first = columns[0]!;
  const last = columns.at(-1)!;
  if (compact) {
    return (
      <ul aria-label={label} className="m-0 list-none p-0">
        {rows.map((r) => (
          <li key={rowKey(r)} className="flex items-center border-b border-line last:border-b-0">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-3.5 py-2">
              <span className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-semibold [overflow-wrap:anywhere]">{first.cell(r)}</span>
                {last.cell(r)}
              </span>
              <span className="text-ink-3 [overflow-wrap:anywhere]">{sub(r)}</span>
            </div>
            <RowMenu name={nameOf ? nameOf(r) : String(first.cell(r))} actions={menuFor(r)} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth }} role="table" aria-label={label}>
        <div role="row" className={cn('grid gap-3 py-2 pl-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted', grid, anyMenu ? 'pr-[52px]' : 'pr-4')}>
          {columns.map((c) => (
            <span key={c.header} role="columnheader" className={cn(c.figure && 'text-right')}>
              {c.header}
            </span>
          ))}
        </div>
        {rows.map((r) => {
          const actions = menuFor(r);
          return (
            <div key={rowKey(r)} role="row" className="flex items-center border-t border-line">
              <div className={cn('grid min-h-11 min-w-0 flex-1 items-center gap-3 py-1.5 pl-4', grid, actions.length ? 'pr-0' : anyMenu ? 'pr-[52px]' : 'pr-4')}>
                {columns.map((c, i) => (
                  <span key={c.header} role="cell" className={cn('min-w-0 [overflow-wrap:anywhere]', i === 0 && 'font-semibold', c.figure && 'text-right tabular-nums')}>
                    {c.cell(r)}
                  </span>
                ))}
              </div>
              <RowMenu name={nameOf ? nameOf(r) : String(first.cell(r))} actions={actions} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
