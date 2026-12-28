import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getWalletAssets, walletAssetsKey } from '@/api/pool';
import { Banner } from '@/components/ui/badge';
import { Muted, SectionTitle } from '@/components/ui/parts';
import { ChartTable } from '@/pages/dashboard/charts';
import { formatDateTime, formatIn, formatUsdt } from '@/lib/format';

/** What the current pool wallet holds of each accepted asset, read on-chain, with its value in USDT. */
export function WalletAssets() {
  const query = useQuery({ queryKey: walletAssetsKey, queryFn: getWalletAssets });
  const w = query.data;
  const error = w?.assets?.find((a) => a.error)?.error;
  return (
    <section aria-label="Assets held" className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
      <SectionTitle>Assets held</SectionTitle>
      {query.isError ? (
        <Banner tone="bad">{errorMessage(query.error)}</Banner>
      ) : !w ? (
        <Muted>Reading the wallet…</Muted>
      ) : !w.known ? (
        <Banner tone="warn">The wallet couldn't be read on-chain now, and there's no earlier reading to show.</Banner>
      ) : (
        <>
          {w.stale ? <Banner tone="warn">The wallet couldn't be read on-chain now. This is the last good reading.</Banner> : null}
          <ChartTable
            caption="Assets held"
            head={['Asset', 'Amount', 'USDT value']}
            rows={[
              ...(w.assets ?? []).map((a) => [a.asset ?? '—', a.amount ? formatIn(a.amount, a.asset, { full: true }) : 'Not read', a.usdtValue ? formatUsdt(a.usdtValue) : 'Not known']),
              ['Total', '', formatUsdt(w.totalUsdtValue)]
            ]}
          />
          {error ? <Banner tone="warn">{error}. The total leaves it out.</Banner> : null}
          {w.readAt ? <span className="text-xs text-muted">Read on-chain {formatDateTime(w.readAt, { zone: true })}</span> : null}
        </>
      )}
    </section>
  );
}
