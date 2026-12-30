import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { bscScanUrl, shortAddress } from '@/lib/address';
import { cn } from '@/lib/utils';

/**
 * An address linking to its page on BscScan, with a button that copies it in full. Cut to its ends with `short`, where
 * the full address is still in the tooltip and is what a screen reader reads.
 */
export function Address({ address, name, short, className }: { address: string; /** whose address it is, for the copy button and the link */ name: string; short?: boolean; className?: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      toast.success(`The ${name} address is copied.`);
    } catch {
      toast.error("The address couldn't be copied. Open it on BscScan and copy it there.");
    }
  };
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1', className)}>
      <a
        href={bscScanUrl(address)}
        target="_blank"
        rel="noopener noreferrer"
        title={address}
        aria-label={`${name}: ${address}, on BscScan, opens in a new tab`}
        className="inline-flex min-w-0 items-center gap-1 font-mono text-[13px] font-normal text-ink-strong underline underline-offset-4"
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">{short ? shortAddress(address) : address}</span>
        <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
      </a>
      <button type="button" aria-label={`Copy the ${name} address`} title="Copy the address" onClick={() => void copy()} className="flex size-7 shrink-0 items-center justify-center rounded-ctl text-ink-2 hover:bg-chip">
        <Copy aria-hidden="true" className="size-3.5" />
      </button>
    </span>
  );
}
