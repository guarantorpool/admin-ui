import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { recalculateInputs } from '@/api/pool';
import { Button } from '@/components/ui/button';
import { can } from '@/lib/permissions';
import { useGrants } from '@/session/SessionProvider';

/**
 * Works the pool's figures out again now instead of tonight, and refreshes every figure on screen. When the GP API
 * refuses, its reason shows under the button.
 */
export function RecalculateButton() {
  const allowed = can(useGrants(), 'POOL.MANAGE');
  const qc = useQueryClient();
  const recalculate = useMutation({
    mutationFn: recalculateInputs,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['pool'] });
      toast.success("Recalculated. Today's figures are replaced.");
    }
  });
  if (!allowed) return null;
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" variant="outline" disabled={recalculate.isPending} onClick={() => recalculate.mutate()}>
        {recalculate.isPending ? 'Recalculating…' : 'Recalculate now'}
      </Button>
      {recalculate.isError ? (
        <span role="alert" className="max-w-xs text-right text-[13px] text-bad-fg">
          {errorMessage(recalculate.error)}
        </span>
      ) : null}
    </span>
  );
}
