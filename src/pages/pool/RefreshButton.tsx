import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { refreshPool } from '@/api/pool';
import { Button } from '@/components/ui/button';
import { can } from '@/lib/permissions';
import { useGrants } from '@/session/SessionProvider';

/** Reads the pool wallet again now and updates every pool figure on the page. */
export function RefreshButton() {
  const allowed = can(useGrants(), 'POOL.MANAGE');
  const qc = useQueryClient();
  const refresh = useMutation({
    mutationFn: refreshPool,
    onSuccess: async (inputs) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['pool'] }), qc.invalidateQueries({ queryKey: ['claims', 'liquidity'] })]);
      if (inputs.liquidFunds?.stale) toast.warning(inputs.liquidFunds.readAt ? "The pool wallet couldn't be read now. The last good figures are shown." : "The pool wallet couldn't be read now, and there's no earlier reading to show.");
      else toast.success('Pool figures refreshed.');
    }
  });
  if (!allowed) return null;
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" variant="outline" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
        {refresh.isPending ? 'Refreshing…' : 'Refresh'}
      </Button>
      {refresh.isError ? (
        <span role="alert" className="max-w-xs text-right text-[13px] text-bad-fg">
          {errorMessage(refresh.error)}
        </span>
      ) : null}
    </span>
  );
}
