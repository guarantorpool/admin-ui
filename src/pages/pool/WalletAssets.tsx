import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getWalletAssets, walletAssetsKey } from '@/api/pool';
import { Banner } from '@/components/ui/badge';
import { Muted, SectionTitle } from '@/components/ui/parts';
import { ChartTable } from '@/pages/dashboard/charts';
import { formatDateTime, formatIn, formatUsdt } from '@/lib/format';

/**
 * What the current pool wallet, at this address, holds of each accepted asset, read on-chain, with its value in USDT.
 * The GP API reads whichever wallet is current, so an answer for another address is never shown as this one's.
 */
export function WalletAssets({ address }: { address: string }) {
  const query = useQuery({ queryKey: walletAssetsKey(address), queryFn: getWalletAssets });
  const w = query.data;
  const unread = (w?.assets ?? []).filter((a) => a.error);
  return (
    <section aria-label="Assets held" className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
      <SectionTitle>Assets held</SectionTitle>
      {query.isError ? (
        <Banner tone="bad">{errorMessage(query.error)}</Banner>
      ) : !w ? (
        <Muted>Reading the wallet…</Muted>
      ) : w.address?.toLowerCase() !== address.toLowerCase() ? (
        <Banner tone="warn">The current pool wallet has changed. Reload the page to see it.</Banner>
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
          {unread.length ? (
            <Banner tone="warn">
              The total leaves out what couldn't be read. {unread.map((a) => `${a.asset}: ${a.error}.`).join(' ')}
            </Banner>
          ) : null}
          {w.readAt ? <span className="text-xs text-muted">Read on-chain {formatDateTime(w.readAt, { zone: true })}</span> : null}
        </>
      )}
    </section>
  );
}
