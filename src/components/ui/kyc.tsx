import { Item, Items, Muted, SectionTitle, StatusPill } from './parts';
import { formatDateTime } from '@/lib/format';
import { verifiedByAdmin, type KycItem } from '@/lib/kyc';
import { kycItemName, kycItemStatus, kycSource, kycStatus } from '@/lib/labels';
import type { Schemas } from '@/api/types';

type Details = Schemas['MemberDetails'] | undefined;

/** A member's KYC in a list: the overall status, and that an admin verified it. */
export function KycCell({ details }: { details: Details }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusPill label={kycStatus(details?.kycStatus)} />
      {verifiedByAdmin(details?.kycStatus, details?.kycVerifiedByLipaAt) ? <span className="text-xs text-muted">By an admin</span> : null}
    </span>
  );
}

/** Where an item came from and when, or that nothing has come yet. */
const cameFrom = (i: KycItem) => [i.source ? kycSource(i.source) : '', i.updatedAt ? `updated ${formatDateTime(i.updatedAt, { zone: true })}` : ''].filter(Boolean).join(' · ') || 'Nothing received yet';

/** The six KYC items, one row each: complete or not, where that came from, when it last changed, and whether it's needed. */
export function KycItems({ items }: { items: readonly KycItem[] | null | undefined }) {
  return (
    <section aria-label="KYC" className="flex flex-col gap-2">
      <SectionTitle>KYC</SectionTitle>
      {items?.length ? (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <Items inset label="KYC">
            {items.map((i) => (
              <Item
                key={i.item}
                beside
                title={kycItemName(i.item)}
                sub={
                  <span className="flex flex-col text-[13px]">
                    <span>{cameFrom(i)}</span>
                    {i.requiredForVerified ? <span>Needed for verified status</span> : null}
                  </span>
                }
                status={<StatusPill label={kycItemStatus(i.complete)} />}
              />
            ))}
          </Items>
        </div>
      ) : (
        <Muted>No KYC items to show.</Muted>
      )}
    </section>
  );
}
